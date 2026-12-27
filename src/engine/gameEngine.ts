import type {
  FlagSpec,
  GameState,
  GovernmentId,
  Nation,
  NationCustomizationPatch,
  NavalStack,
  PendingNavalOrder,
  PendingOrder,
  TurnEvent,
  VassalStance,
} from '../types/game';
import { GOVERNMENTS } from '../data/governments';
import { WORLD_MAP, getAllNeighbors, getSeaZoneNeighbors, isSeaCrossing } from '../data/worldMap';
import { deriveVassalColor } from '../data/scenarios';
import {
  TERRAIN_DEFS,
  buildOwnershipIndex,
  getNationEconomy,
  getNationTerritories,
  getPeaceTermsAcceptance,
  getRecruitCost,
  getShipBuildCost,
  getTechUpgradeCost,
  getTotalControlledTerritories,
  getVassalizationAcceptance,
  getVassalsOf,
} from './selectors';
import { computeAiDecisions } from './aiEngine';

export const SHIP_TRANSPORT_CAPACITY = 10;

function cloneState(state: GameState): GameState {
  const clonedSeaZones: Record<string, Record<string, NavalStack>> = {};
  for (const [szId, fleets] of Object.entries(state.seaZones ?? {})) {
    clonedSeaZones[szId] = Object.fromEntries(
      Object.entries(fleets).map(([nid, stack]) => [nid, { ...stack }])
    );
  }
  return {
    ...state,
    territories: Object.fromEntries(Object.entries(state.territories).map(([k, v]) => [k, { ...v }])),
    nations: Object.fromEntries(
      Object.entries(state.nations).map(([k, v]) => [
        k,
        {
          ...v,
          traits: [...v.traits],
          allies: [...v.allies],
          atWarWith: [...v.atWarWith],
          tradePacts: [...v.tradePacts],
          truces: { ...v.truces },
          relations: { ...v.relations },
        },
      ])
    ),
    pendingOrders: state.pendingOrders.map((o) => ({ ...o })),
    lastTurnBattles: [...state.lastTurnBattles],
    seaZones: clonedSeaZones,
    pendingNavalOrders: (state.pendingNavalOrders ?? []).map((o) => ({ ...o })),
    lastTurnNavalBattles: [...(state.lastTurnNavalBattles ?? [])],
    events: [...state.events],
  };
}

function addEvent(
  state: GameState,
  kind: TurnEvent['kind'],
  text: string,
  nationIds?: string[],
  focusTerritoryId?: string
): void {
  const evt: TurnEvent = {
    id: `evt-${state.turn}-${state.events.length}-${Math.random().toString(36).slice(2, 6)}`,
    turn: state.turn,
    kind,
    text,
    nationIds,
    focusTerritoryId,
  };
  state.events = [evt, ...state.events].slice(0, 80);
}

export const COLONIZE_GOLD_COST = 40;
export const COLONIZE_MANPOWER_COST = 5;

export function recruitTroops(state: GameState, territoryId: string, count: number): GameState {
  const t = state.territories[territoryId];
  if (!t || !t.ownerId || count <= 0) return state;
  const nation = state.nations[t.ownerId];
  if (!nation) return state;

  const { gold, manpower } = getRecruitCost(nation, count);
  if (nation.treasury < gold || nation.manpower < manpower) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= gold;
  next.nations[nation.id].manpower -= manpower;
  next.territories[territoryId].troops += count;
  return next;
}

export function buildStructure(
  state: GameState,
  territoryId: string,
  kind: 'economy' | 'barracks' | 'fort'
): GameState {
  const t = state.territories[territoryId];
  if (!t || !t.ownerId) return state;
  const nation = state.nations[t.ownerId];
  if (!nation) return state;

  const discount = nation.traits.includes('golden_treasury') ? 0.85 : 1.0;
  let cost = 0;
  if (kind === 'economy') {
    if (t.economy >= 20) return state;
    cost = Math.round((55 + t.economy * 8) * discount);
  } else if (kind === 'barracks') {
    if (t.barracks >= 5) return state;
    cost = Math.round((70 + t.barracks * 28) * discount);
  } else {
    if (t.fortLevel >= 5) return state;
    const fortDisc = nation.traits.includes('fortress_mentality') ? 0.78 : 1.0;
    cost = Math.round((65 + t.fortLevel * 32) * discount * fortDisc);
  }

  if (nation.treasury < cost) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= cost;
  if (kind === 'economy') next.territories[territoryId].economy += 1;
  else if (kind === 'barracks') next.territories[territoryId].barracks += 1;
  else next.territories[territoryId].fortLevel += 1;
  return next;
}

export function upgradeTech(state: GameState, nationId: string): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.techLevel >= 8) return state;
  const cost = getTechUpgradeCost(nation);
  if (nation.treasury < cost) return state;

  const next = cloneState(state);
  next.nations[nationId].treasury -= cost;
  next.nations[nationId].techLevel += 1;
  addEvent(next, 'economy', `${nation.name} advanced to Technology Level ${next.nations[nationId].techLevel}.`, [nationId]);
  return next;
}

export function relocateCapital(state: GameState, nationId: string, territoryId: string): GameState {
  const t = state.territories[territoryId];
  const nation = state.nations[nationId];
  if (!t || !nation || t.ownerId !== nationId || nation.capitalId === territoryId) return state;
  if (nation.treasury < 80) return state;

  const next = cloneState(state);
  next.nations[nationId].treasury -= 80;
  next.nations[nationId].capitalId = territoryId;
  addEvent(next, 'system', `${nation.name} relocated its capital to ${WORLD_MAP.byId[territoryId]?.name ?? territoryId}.`, [nationId]);
  return next;
}

export function colonizeProvince(state: GameState, nationId: string, territoryId: string): GameState {
  const t = state.territories[territoryId];
  const nation = state.nations[nationId];
  if (!t || t.ownerId !== null || !nation || nation.isEliminated) return state;
  if (nation.treasury < COLONIZE_GOLD_COST || nation.manpower < COLONIZE_MANPOWER_COST) return state;

  const hasAdjacentOwned = getAllNeighbors(territoryId).some(
    (nid) => state.territories[nid]?.ownerId === nationId
  );
  if (!hasAdjacentOwned) return state;

  const next = cloneState(state);
  next.nations[nationId].treasury -= COLONIZE_GOLD_COST;
  next.nations[nationId].manpower -= COLONIZE_MANPOWER_COST;
  next.territories[territoryId].ownerId = nationId;
  next.territories[territoryId].troops = 5;
  const tName = WORLD_MAP.byId[territoryId]?.name ?? territoryId;
  addEvent(next, 'conquest', `${nation.name} settled and claimed ${tName}.`, [nationId], territoryId);
  return checkVictory(next);
}

export function switchPlayerNation(state: GameState, newNationId: string): GameState {
  const target = state.nations[newNationId];
  if (!target || newNationId === state.playerNationId) return state;

  const next = cloneState(state);
  const oldPlayerId = next.playerNationId;
  const oldName = next.nations[oldPlayerId]?.name ?? 'Previous Nation';
  next.playerNationId = newNationId;
  for (const n of Object.values(next.nations)) {
    n.isPlayer = n.id === newNationId;
  }
  next.pendingOrders = next.pendingOrders.filter((o) => o.nationId !== oldPlayerId);
  next.pendingNavalOrders = next.pendingNavalOrders.filter((o) => o.nationId !== oldPlayerId);
  addEvent(
    next,
    'system',
    `Command transferred from ${oldName} to ${target.name}.`,
    [newNationId],
    target.capitalId ?? undefined
  );
  return next;
}

export function buildShips(
  state: GameState,
  territoryId: string,
  seaZoneId: string,
  count: number
): GameState {
  const t = state.territories[territoryId];
  const st = WORLD_MAP.byId[territoryId];
  if (!t || !t.ownerId || !st || count <= 0) return state;
  if (!st.adjacentSeaZones.includes(seaZoneId)) return state;
  const nation = state.nations[t.ownerId];
  if (!nation || nation.isEliminated) return state;

  const { gold, manpower } = getShipBuildCost(nation, count);
  if (nation.treasury < gold || nation.manpower < manpower) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= gold;
  next.nations[nation.id].manpower -= manpower;
  if (!next.seaZones[seaZoneId]) next.seaZones[seaZoneId] = {};
  const existing = next.seaZones[seaZoneId][nation.id] ?? { ships: 0, embarkedTroops: 0 };
  next.seaZones[seaZoneId][nation.id] = {
    ships: existing.ships + count,
    embarkedTroops: existing.embarkedTroops,
  };
  if (nation.isPlayer) {
    const szName = WORLD_MAP.seaZoneById[seaZoneId]?.name ?? seaZoneId;
    addEvent(next, 'economy', `Launched ${count} warship${count > 1 ? 's' : ''} into ${szName}.`, [nation.id], territoryId);
  }
  return next;
}

export function queueNavalOrder(
  state: GameState,
  order: Omit<PendingNavalOrder, 'id'>
): GameState {
  const nation = state.nations[order.nationId];
  if (!nation || nation.isEliminated) return state;

  const existingOrders = state.pendingNavalOrders ?? [];
  const next = cloneState(state);

  if (order.kind === 'embark') {
    const fromT = state.territories[order.fromId];
    const fromStatic = WORLD_MAP.byId[order.fromId];
    if (!fromT || fromT.ownerId !== order.nationId || !fromStatic) return state;
    if (!fromStatic.adjacentSeaZones.includes(order.toId)) return state;
    const fleet = state.seaZones?.[order.toId]?.[order.nationId];
    if (!fleet || fleet.ships <= 0) return state;

    const alreadyLandOut = state.pendingOrders
      .filter((o) => o.fromId === order.fromId)
      .reduce((acc, o) => acc + o.troops, 0);
    const alreadyEmbarkOut = existingOrders
      .filter((o) => o.kind === 'embark' && o.fromId === order.fromId)
      .reduce((acc, o) => acc + o.troops, 0);
    const alreadyEmbarkToZone = existingOrders
      .filter((o) => o.kind === 'embark' && o.nationId === order.nationId && o.toId === order.toId)
      .reduce((acc, o) => acc + o.troops, 0);

    const availTroops = Math.max(0, fromT.troops - 1 - alreadyLandOut - alreadyEmbarkOut);
    const availCap = Math.max(0, fleet.ships * SHIP_TRANSPORT_CAPACITY - fleet.embarkedTroops - alreadyEmbarkToZone);
    const troops = Math.min(order.troops, availTroops, availCap);
    if (troops <= 0) return state;

    next.pendingNavalOrders.push({
      id: `nav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nationId: order.nationId,
      kind: 'embark',
      fromId: order.fromId,
      toId: order.toId,
      ships: 0,
      troops,
    });
    return next;
  }

  if (order.kind === 'sail') {
    if (!getSeaZoneNeighbors(order.fromId).includes(order.toId)) return state;
    const fleet = state.seaZones?.[order.fromId]?.[order.nationId];
    if (!fleet || fleet.ships <= 0) return state;

    const alreadySailingShips = existingOrders
      .filter((o) => o.kind === 'sail' && o.nationId === order.nationId && o.fromId === order.fromId)
      .reduce((acc, o) => acc + o.ships, 0);
    const alreadySailingTroops = existingOrders
      .filter((o) => o.kind === 'sail' && o.nationId === order.nationId && o.fromId === order.fromId)
      .reduce((acc, o) => acc + o.troops, 0);

    const availShips = Math.max(0, fleet.ships - alreadySailingShips);
    const availTroops = Math.max(0, fleet.embarkedTroops - alreadySailingTroops);
    const ships = Math.min(order.ships, availShips);
    if (ships <= 0) return state;
    const troops = Math.min(order.troops, availTroops, ships * SHIP_TRANSPORT_CAPACITY);

    next.pendingNavalOrders.push({
      id: `nav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nationId: order.nationId,
      kind: 'sail',
      fromId: order.fromId,
      toId: order.toId,
      ships,
      troops,
    });
    return next;
  }

  if (order.kind === 'disembark') {
    const sz = WORLD_MAP.seaZoneById[order.fromId];
    const toT = state.territories[order.toId];
    if (!sz || !toT || !sz.coastalProvinces.includes(order.toId)) return state;
    const fleet = state.seaZones?.[order.fromId]?.[order.nationId];
    if (!fleet || fleet.embarkedTroops <= 0) return state;

    const alreadyOut = existingOrders
      .filter((o) => (o.kind === 'disembark' || o.kind === 'sail') && o.nationId === order.nationId && o.fromId === order.fromId)
      .reduce((acc, o) => acc + o.troops, 0);
    const availTroops = Math.max(0, fleet.embarkedTroops - alreadyOut);
    const troops = Math.min(order.troops, availTroops);
    if (troops <= 0) return state;

    const targetOwner = toT.ownerId;
    if (targetOwner !== null && targetOwner !== order.nationId) {
      const targetNation = next.nations[targetOwner];
      const isSameRealm = targetNation?.overlordId === order.nationId || nation.overlordId === targetOwner;
      if (!isSameRealm && !nation.atWarWith.includes(targetOwner)) {
        if (nation.allies.includes(targetOwner)) return state;
        const afterWar = declareWar(next, order.nationId, targetOwner);
        afterWar.pendingNavalOrders.push({
          id: `nav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nationId: order.nationId,
          kind: 'disembark',
          fromId: order.fromId,
          toId: order.toId,
          ships: 0,
          troops,
        });
        return afterWar;
      }
    }

    next.pendingNavalOrders.push({
      id: `nav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nationId: order.nationId,
      kind: 'disembark',
      fromId: order.fromId,
      toId: order.toId,
      ships: 0,
      troops,
    });
    return next;
  }

  return state;
}

export function cancelNavalOrder(state: GameState, orderId: string): GameState {
  const next = cloneState(state);
  next.pendingNavalOrders = next.pendingNavalOrders.filter((o) => o.id !== orderId);
  return next;
}

export function queueOrder(
  state: GameState,
  fromId: string,
  toId: string,
  troops: number
): GameState {
  const fromT = state.territories[fromId];
  const toT = state.territories[toId];
  if (!fromT || !fromT.ownerId || !toT || troops <= 0) return state;
  if (!getAllNeighbors(fromId).includes(toId)) return state;

  const nation = state.nations[fromT.ownerId];
  if (!nation) return state;

  // Check queued troops already leaving fromId
  const alreadyQueued = state.pendingOrders
    .filter((o) => o.fromId === fromId)
    .reduce((acc, o) => acc + o.troops, 0);
  const available = Math.max(0, fromT.troops - 1 - alreadyQueued);
  const actualTroops = Math.min(troops, available);
  if (actualTroops <= 0) return state;

  const next = cloneState(state);
  const targetOwner = toT.ownerId;
  // Auto-declare war if attacking a claimed non-friendly nation without war state
  if (targetOwner !== null && targetOwner !== nation.id) {
    const targetNation = next.nations[targetOwner];
    const isSameRealm = targetNation?.overlordId === nation.id || nation.overlordId === targetOwner;
    if (!isSameRealm && !nation.atWarWith.includes(targetOwner)) {
      if (nation.allies.includes(targetOwner)) {
        // Must break alliance first or disallow accidental attack
        return state;
      }
      // Declare war automatically on invasion order
      const afterWar = declareWar(next, nation.id, targetOwner);
      afterWar.pendingOrders.push({
        id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nationId: nation.id,
        fromId,
        toId,
        troops: actualTroops,
        isSeaCrossing: isSeaCrossing(fromId, toId),
      });
      return afterWar;
    }
  }

  next.pendingOrders.push({
    id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nationId: nation.id,
    fromId,
    toId,
    troops: actualTroops,
    isSeaCrossing: isSeaCrossing(fromId, toId),
  });
  return next;
}

export function cancelOrder(state: GameState, orderId: string): GameState {
  const next = cloneState(state);
  next.pendingOrders = next.pendingOrders.filter((o) => o.id !== orderId);
  return next;
}

export function updateNationCustomization(
  state: GameState,
  nationId: string,
  patch: NationCustomizationPatch
): GameState {
  const nation = state.nations[nationId];
  if (!nation) return state;

  const next = cloneState(state);
  const target = next.nations[nationId];
  if (patch.name !== undefined && patch.name.trim()) target.name = patch.name.trim();
  if (patch.color !== undefined) target.color = patch.color;
  if (patch.flag !== undefined) target.flag = patch.flag;
  if (patch.government !== undefined) target.government = patch.government;
  if (patch.motto !== undefined) target.motto = patch.motto;
  if (patch.traits !== undefined) target.traits = patch.traits.slice(0, 2);
  if (patch.syncColorWithOverlord !== undefined) {
    target.syncColorWithOverlord = patch.syncColorWithOverlord;
  }

  // If this nation is synced to its overlord, recompute derived color
  if (target.syncColorWithOverlord && target.overlordId && next.nations[target.overlordId]) {
    const siblings = getVassalsOf(next, target.overlordId);
    const idx = Math.max(0, siblings.findIndex((v) => v.id === nationId));
    target.color = deriveVassalColor(next.nations[target.overlordId].color, idx);
  }

  // If this nation is an overlord and changed color, update all synced vassals!
  if (patch.color !== undefined) {
    const vassals = getVassalsOf(next, nationId);
    vassals.forEach((v, idx) => {
      if (v.syncColorWithOverlord) {
        next.nations[v.id].color = deriveVassalColor(target.color, idx);
      }
    });
  }

  return next;
}

// --- VASSAL MECHANICS ---

export interface ReleaseVassalOptions {
  name: string;
  color: string;
  flag: FlagSpec;
  government: GovernmentId;
  motto?: string;
  syncColorWithOverlord?: boolean;
  tributeRate?: number;
}

export function releaseVassal(
  state: GameState,
  overlordId: string,
  territoryIds: string[],
  opts: ReleaseVassalOptions
): GameState {
  const overlord = state.nations[overlordId];
  if (!overlord) return state;

  const validIds = territoryIds.filter(
    (tid) => state.territories[tid]?.ownerId === overlordId && tid !== overlord.capitalId
  );
  if (validIds.length === 0) return state;

  const next = cloneState(state);
  const existingVassalCount = getVassalsOf(next, overlordId).length;
  const newId = `V_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`.toUpperCase();

  const finalColor = opts.syncColorWithOverlord
    ? deriveVassalColor(overlord.color, existingVassalCount)
    : opts.color;

  const newVassal: Nation = {
    id: newId,
    name: opts.name.trim() || 'Autonomous Duchy',
    color: finalColor,
    flag: opts.flag,
    government: opts.government,
    motto: opts.motto ?? `Loyal Subject of ${overlord.name}`,
    traits: [],
    capitalId: validIds[0],
    treasury: 180,
    manpower: 100,
    techLevel: Math.max(1, overlord.techLevel - 1),
    stability: 85,
    isPlayer: false,
    isEliminated: false,
    overlordId,
    tributeRate: opts.tributeRate ?? 0.25,
    loyalty: 88,
    vassalStance: 'supportive',
    syncColorWithOverlord: Boolean(opts.syncColorWithOverlord),
    allies: [],
    atWarWith: [...overlord.atWarWith],
    truces: {},
    tradePacts: [overlordId],
    relations: { [overlordId]: 80 },
    aiPersonality: 'defensive',
  };

  next.nations[newId] = newVassal;
  for (const enemyId of overlord.atWarWith) {
    if (next.nations[enemyId] && !next.nations[enemyId].atWarWith.includes(newId)) {
      next.nations[enemyId].atWarWith.push(newId);
    }
  }
  if (!next.nations[overlordId].tradePacts.includes(newId)) {
    next.nations[overlordId].tradePacts.push(newId);
  }
  next.nations[overlordId].relations[newId] = 80;

  for (const tid of validIds) {
    next.territories[tid].ownerId = newId;
  }

  addEvent(
    next,
    'vassal',
    `${overlord.name} established the vassal state of ${newVassal.name} (${validIds.length} territories).`,
    [overlordId, newId]
  );

  return next;
}

export function demandVassalization(state: GameState, overlordId: string, targetId: string): { state: GameState; accepted: boolean; reason: string } {
  const check = getVassalizationAcceptance(state, overlordId, targetId);
  if (!check.accepted) {
    return { state, accepted: false, reason: check.reason };
  }

  const next = cloneState(state);
  const overlord = next.nations[overlordId];
  const target = next.nations[targetId];
  if (!overlord || !target) return { state, accepted: false, reason: 'Invalid nation' };

  target.overlordId = overlordId;
  target.tributeRate = 0.25;
  target.loyalty = 68;
  target.vassalStance = 'supportive';
  target.allies = [];
  // End war if any & inherit overlord wars
  target.atWarWith = target.atWarWith.filter((id) => id !== overlordId);
  overlord.atWarWith = overlord.atWarWith.filter((id) => id !== targetId);
  for (const enemyId of overlord.atWarWith) {
    if (!target.atWarWith.includes(enemyId)) target.atWarWith.push(enemyId);
    if (next.nations[enemyId] && !next.nations[enemyId].atWarWith.includes(targetId)) {
      next.nations[enemyId].atWarWith.push(targetId);
    }
  }

  addEvent(next, 'vassal', `${target.name} swore fealty as a vassal of ${overlord.name}!`, [overlordId, targetId]);
  return { state: next, accepted: true, reason: check.reason };
}

export function setVassalTribute(state: GameState, vassalId: string, rate: number): GameState {
  if (!state.nations[vassalId]?.overlordId) return state;
  const next = cloneState(state);
  next.nations[vassalId].tributeRate = rate;
  return next;
}

export function setVassalStance(state: GameState, vassalId: string, stance: VassalStance): GameState {
  if (!state.nations[vassalId]?.overlordId) return state;
  const next = cloneState(state);
  next.nations[vassalId].vassalStance = stance;
  return next;
}

export function placateVassal(state: GameState, overlordId: string, vassalId: string): GameState {
  const overlord = state.nations[overlordId];
  const vassal = state.nations[vassalId];
  if (!overlord || !vassal || vassal.overlordId !== overlordId || overlord.treasury < 75) return state;

  const next = cloneState(state);
  next.nations[overlordId].treasury -= 75;
  next.nations[vassalId].loyalty = Math.min(100, next.nations[vassalId].loyalty + 20);
  next.nations[vassalId].relations[overlordId] = Math.min(100, (next.nations[vassalId].relations[overlordId] ?? 0) + 15);
  return next;
}

export function subsidizeVassal(state: GameState, overlordId: string, vassalId: string): GameState {
  const overlord = state.nations[overlordId];
  const vassal = state.nations[vassalId];
  if (!overlord || !vassal || vassal.overlordId !== overlordId || overlord.treasury < 100) return state;

  const next = cloneState(state);
  next.nations[overlordId].treasury -= 100;
  next.nations[vassalId].treasury += 100;
  next.nations[vassalId].manpower += 40;
  next.nations[vassalId].loyalty = Math.min(100, next.nations[vassalId].loyalty + 14);
  return next;
}

export function grantTerritoryToVassal(state: GameState, overlordId: string, vassalId: string, territoryId: string): GameState {
  const overlord = state.nations[overlordId];
  const vassal = state.nations[vassalId];
  const t = state.territories[territoryId];
  if (!overlord || !vassal || !t) return state;
  if (vassal.overlordId !== overlordId || t.ownerId !== overlordId || territoryId === overlord.capitalId) return state;

  const next = cloneState(state);
  next.territories[territoryId].ownerId = vassalId;
  next.nations[vassalId].loyalty = Math.min(100, next.nations[vassalId].loyalty + 18);
  addEvent(
    next,
    'vassal',
    `${overlord.name} ceded ${WORLD_MAP.byId[territoryId]?.name ?? territoryId} to its vassal ${vassal.name}.`,
    [overlordId, vassalId]
  );
  return next;
}

export function annexVassal(state: GameState, overlordId: string, vassalId: string): GameState {
  const overlord = state.nations[overlordId];
  const vassal = state.nations[vassalId];
  if (!overlord || !vassal || vassal.overlordId !== overlordId || vassal.loyalty < 80) return state;

  const next = cloneState(state);
  const owned = getNationTerritories(next, vassalId);
  for (const t of owned) {
    next.territories[t.id].ownerId = overlordId;
  }
  next.nations[overlordId].treasury += Math.round(vassal.treasury * 0.5);
  next.nations[overlordId].manpower += Math.round(vassal.manpower * 0.5);
  next.nations[vassalId].isEliminated = true;
  next.nations[vassalId].overlordId = null;
  next.pendingOrders = next.pendingOrders.filter((o) => o.nationId !== vassalId);

  addEvent(next, 'vassal', `${overlord.name} peacefully integrated ${vassal.name} into the realm!`, [overlordId, vassalId]);
  return checkVictory(next);
}

export function liberateVassal(state: GameState, overlordId: string, vassalId: string): GameState {
  const vassal = state.nations[vassalId];
  if (!vassal || vassal.overlordId !== overlordId) return state;

  const next = cloneState(state);
  next.nations[vassalId].overlordId = null;
  next.nations[vassalId].syncColorWithOverlord = false;
  next.nations[vassalId].loyalty = 75;
  addEvent(next, 'vassal', `${state.nations[overlordId].name} granted full independence to ${vassal.name}.`, [overlordId, vassalId]);
  return next;
}

export function declareIndependence(state: GameState, vassalId: string): GameState {
  const vassal = state.nations[vassalId];
  if (!vassal || !vassal.overlordId) return state;
  const overlordId = vassal.overlordId;

  const next = cloneState(state);
  next.nations[vassalId].overlordId = null;
  next.nations[vassalId].syncColorWithOverlord = false;
  addEvent(next, 'rebellion', `${vassal.name} declared independence from ${state.nations[overlordId].name}!`, [vassalId, overlordId]);
  return declareWar(next, vassalId, overlordId);
}

// --- DIPLOMACY ---

export function declareWar(state: GameState, attackerId: string, targetId: string): GameState {
  if (attackerId === targetId) return state;
  const attacker = state.nations[attackerId];
  const target = state.nations[targetId];
  if (!attacker || !target || attacker.isEliminated || target.isEliminated) return state;
  if (attacker.atWarWith.includes(targetId)) return state;

  const next = cloneState(state);
  const a = next.nations[attackerId];
  const b = next.nations[targetId];

  a.allies = a.allies.filter((id) => id !== targetId);
  b.allies = b.allies.filter((id) => id !== attackerId);
  a.tradePacts = a.tradePacts.filter((id) => id !== targetId);
  b.tradePacts = b.tradePacts.filter((id) => id !== attackerId);

  if (!a.atWarWith.includes(targetId)) a.atWarWith.push(targetId);
  if (!b.atWarWith.includes(attackerId)) b.atWarWith.push(attackerId);
  a.relations[targetId] = -90;
  b.relations[attackerId] = -90;

  // Call vassals of both sides into the war
  for (const v of getVassalsOf(next, attackerId)) {
    if (v.id !== targetId && !v.atWarWith.includes(targetId)) {
      v.atWarWith.push(targetId);
      if (!b.atWarWith.includes(v.id)) b.atWarWith.push(v.id);
    }
  }
  for (const v of getVassalsOf(next, targetId)) {
    if (v.id !== attackerId && !v.atWarWith.includes(attackerId)) {
      v.atWarWith.push(attackerId);
      if (!a.atWarWith.includes(v.id)) a.atWarWith.push(v.id);
    }
  }

  addEvent(next, 'war', `${a.name} declared war on ${b.name}!`, [attackerId, targetId]);
  return next;
}

export function proposePeace(
  state: GameState,
  proposerId: string,
  targetId: string,
  mode: 'white_peace' | 'reparations' | 'force_vassal'
): { state: GameState; accepted: boolean; summary: string } {
  const check = getPeaceTermsAcceptance(state, proposerId, targetId, mode);
  if (!check.accepted) {
    return { state, accepted: false, summary: check.summary };
  }

  const next = cloneState(state);
  const proposer = next.nations[proposerId];
  const target = next.nations[targetId];
  if (!proposer || !target) return { state, accepted: false, summary: 'Invalid nations' };

  proposer.atWarWith = proposer.atWarWith.filter((id) => id !== targetId);
  target.atWarWith = target.atWarWith.filter((id) => id !== proposerId);
  proposer.truces[targetId] = next.turn + 5;
  target.truces[proposerId] = next.turn + 5;
  next.pendingOrders = next.pendingOrders.filter(
    (o) =>
      !(o.nationId === proposerId && next.territories[o.toId]?.ownerId === targetId) &&
      !(o.nationId === targetId && next.territories[o.toId]?.ownerId === proposerId)
  );

  // Also end war with proposer's vassals
  for (const v of getVassalsOf(next, proposerId)) {
    v.atWarWith = v.atWarWith.filter((id) => id !== targetId);
    target.atWarWith = target.atWarWith.filter((id) => id !== v.id);
  }

  if (mode === 'reparations') {
    const payment = Math.min(target.treasury, 180);
    target.treasury -= payment;
    proposer.treasury += payment;
    addEvent(next, 'peace', `${target.name} signed a peace treaty paying ${payment}g reparations to ${proposer.name}.`, [proposerId, targetId]);
  } else if (mode === 'force_vassal') {
    target.overlordId = proposerId;
    target.tributeRate = 0.25;
    target.loyalty = 58;
    target.vassalStance = 'supportive';
    target.allies = [];
    // Release any vassals target held
    for (const tv of getVassalsOf(next, targetId)) {
      tv.overlordId = proposerId;
      tv.loyalty = 65;
    }
    addEvent(next, 'vassal', `${target.name} capitulated and became a vassal of ${proposer.name}!`, [proposerId, targetId]);
  } else {
    addEvent(next, 'peace', `${proposer.name} and ${target.name} signed a White Peace.`, [proposerId, targetId]);
  }

  return { state: next, accepted: true, summary: check.summary };
}

export function improveRelations(state: GameState, actorId: string, targetId: string): GameState {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.treasury < 40) return state;

  const next = cloneState(state);
  next.nations[actorId].treasury -= 40;
  next.nations[targetId].relations[actorId] = Math.min(100, (next.nations[targetId].relations[actorId] ?? 0) + 22);
  next.nations[actorId].relations[targetId] = Math.min(100, (next.nations[actorId].relations[targetId] ?? 0) + 22);
  return next;
}

export function formAlliance(state: GameState, actorId: string, targetId: string): { state: GameState; accepted: boolean } {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.atWarWith.includes(targetId) || target.overlordId) {
    return { state, accepted: false };
  }
  const rel = target.relations[actorId] ?? 0;
  if (rel < 20 && !actor.traits.includes('diplomatic_corps')) {
    return { state, accepted: false };
  }

  const next = cloneState(state);
  if (!next.nations[actorId].allies.includes(targetId)) next.nations[actorId].allies.push(targetId);
  if (!next.nations[targetId].allies.includes(actorId)) next.nations[targetId].allies.push(actorId);
  addEvent(next, 'alliance', `${actor.name} and ${target.name} forged a Grand Alliance.`, [actorId, targetId]);
  return { state: next, accepted: true };
}

export function breakAlliance(state: GameState, actorId: string, targetId: string): GameState {
  const next = cloneState(state);
  if (next.nations[actorId]) {
    next.nations[actorId].allies = next.nations[actorId].allies.filter((id) => id !== targetId);
  }
  if (next.nations[targetId]) {
    next.nations[targetId].allies = next.nations[targetId].allies.filter((id) => id !== actorId);
    next.nations[targetId].relations[actorId] = Math.max(-100, (next.nations[targetId].relations[actorId] ?? 0) - 35);
  }
  return next;
}

export function signTradePact(state: GameState, actorId: string, targetId: string): GameState {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.atWarWith.includes(targetId) || actor.tradePacts.includes(targetId)) return state;
  if (actor.treasury < 50) return state;

  const next = cloneState(state);
  next.nations[actorId].treasury -= 50;
  next.nations[actorId].tradePacts.push(targetId);
  next.nations[targetId].tradePacts.push(actorId);
  next.nations[targetId].relations[actorId] = Math.min(100, (next.nations[targetId].relations[actorId] ?? 0) + 12);
  addEvent(next, 'economy', `${actor.name} signed a Trade Pact with ${target.name}.`, [actorId, targetId]);
  return next;
}

// --- TURN RESOLUTION ---

function computeAttackPower(nation: Nation, troops: number, isSea: boolean, fromTerritoryId: string): number {
  const gov = GOVERNMENTS[nation.government];
  const terrain = WORLD_MAP.byId[fromTerritoryId]?.terrain ?? 'plains';
  const terrainAtk = TERRAIN_DEFS[terrain]?.attackMod ?? 0;
  let mult = 1 + gov.attackMod + terrainAtk + (nation.techLevel - 1) * 0.1;
  if (nation.traits.includes('iron_discipline')) mult += 0.12;
  if (isSea && !nation.traits.includes('maritime_hegemony')) mult -= 0.1;
  return troops * Math.max(0.5, mult);
}

function computeDefensePower(
  nation: Nation,
  troops: number,
  fortLevel: number,
  isCapital: boolean,
  territoryId: string
): number {
  const gov = GOVERNMENTS[nation.government];
  const terrain = WORLD_MAP.byId[territoryId]?.terrain ?? 'plains';
  const terrainDef = TERRAIN_DEFS[terrain]?.defenseMod ?? 0;
  let mult = 1 + gov.defenseMod + terrainDef + (nation.techLevel - 1) * 0.1 + fortLevel * 0.22;
  if (isCapital) mult += 0.15;
  if (nation.traits.includes('fortress_mentality')) mult += 0.18;
  return troops * Math.max(0.6, mult);
}

function checkVictory(state: GameState): GameState {
  if (state.sandboxContinued) return state;
  const totalTerritories = Object.keys(state.territories).length;
  const playerControlled = getTotalControlledTerritories(state, state.playerNationId);
  const aliveIndependents = Object.values(state.nations).filter((n) => !n.isEliminated && !n.overlordId);

  if (playerControlled / Math.max(1, totalTerritories) >= 0.45 || (aliveIndependents.length <= 1 && playerControlled > 0)) {
    state.victoryAchieved = true;
  }
  return state;
}

function computeNavalPower(nation: Nation, ships: number): number {
  let mult = 1 + (nation.techLevel - 1) * 0.12;
  if (nation.traits.includes('maritime_hegemony')) mult += 0.25;
  if (nation.traits.includes('iron_discipline')) mult += 0.08;
  return ships * mult;
}

export function resolveTurn(state: GameState): GameState {
  let next = cloneState(state);
  next.lastTurnBattles = [];
  next.lastTurnNavalBattles = [];

  // 1. AI decisions
  const ai = computeAiDecisions(next);

  for (const sb of ai.shipBuilds) {
    const n = next.nations[next.territories[sb.territoryId]?.ownerId ?? ''];
    if (n && n.treasury >= sb.costGold && n.manpower >= sb.costManpower) {
      n.treasury -= sb.costGold;
      n.manpower -= sb.costManpower;
      if (!next.seaZones[sb.seaZoneId]) next.seaZones[sb.seaZoneId] = {};
      const cur = next.seaZones[sb.seaZoneId][n.id] ?? { ships: 0, embarkedTroops: 0 };
      next.seaZones[sb.seaZoneId][n.id] = { ships: cur.ships + sb.count, embarkedTroops: cur.embarkedTroops };
    }
  }

  for (const b of ai.builds) {
    const t = next.territories[b.territoryId];
    const n = t && t.ownerId ? next.nations[t.ownerId] : null;
    if (n && n.treasury >= b.cost) {
      n.treasury -= b.cost;
      if (b.kind === 'economy') t.economy = Math.min(20, t.economy + 1);
      else if (b.kind === 'barracks') t.barracks = Math.min(5, t.barracks + 1);
      else t.fortLevel = Math.min(5, t.fortLevel + 1);
    }
  }

  for (const r of ai.recruits) {
    const t = next.territories[r.territoryId];
    const n = t && t.ownerId ? next.nations[t.ownerId] : null;
    if (n && n.treasury >= r.costGold && n.manpower >= r.amount) {
      n.treasury -= r.costGold;
      n.manpower -= r.amount;
      t.troops += r.amount;
    }
  }

  for (const w of ai.declareWars) {
    next = declareWar(next, w.attackerId, w.targetId);
  }

  for (const p of ai.makePeaces) {
    const res = proposePeace(next, p.nationA, p.nationB, 'white_peace');
    if (res.accepted) next = res.state;
  }

  const allOrders: PendingOrder[] = [...next.pendingOrders, ...ai.orders];
  next.pendingOrders = [];

  // 2a. Execute friendly troop transfers first, collect unclaimed expeditions, and group hostile assaults
  const unclaimedGroups = new Map<string, Map<string, PendingOrder[]>>();
  const assaultGroups = new Map<string, PendingOrder[]>();

  for (const ord of allOrders) {
    const fromT = next.territories[ord.fromId];
    const toT = next.territories[ord.toId];
    if (!fromT || !toT) continue;
    if (fromT.ownerId !== ord.nationId) continue;

    if (toT.ownerId === ord.nationId) {
      const sendCount = Math.min(ord.troops, Math.max(0, fromT.troops - 1));
      if (sendCount <= 0) continue;
      fromT.troops -= sendCount;
      toT.troops += sendCount;
      continue;
    }

    if (toT.ownerId === null) {
      let byNation = unclaimedGroups.get(ord.toId);
      if (!byNation) {
        byNation = new Map<string, PendingOrder[]>();
        unclaimedGroups.set(ord.toId, byNation);
      }
      let grp = byNation.get(ord.nationId);
      if (!grp) {
        grp = [];
        byNation.set(ord.nationId, grp);
      }
      grp.push(ord);
      continue;
    }

    const key = `${ord.nationId}::${ord.toId}`;
    let grp = assaultGroups.get(key);
    if (!grp) {
      grp = [];
      assaultGroups.set(key, grp);
    }
    grp.push(ord);
  }

  // 2b-unclaimed. Resolve frontier colonization & unclaimed province races
  for (const [toId, byNation] of unclaimedGroups.entries()) {
    const toT = next.territories[toId];
    if (!toT || toT.ownerId !== null) continue;

    const contenders: {
      nationId: string;
      troops: number;
      power: number;
      contributors: { fromId: string; sent: number }[];
    }[] = [];

    for (const [nid, ordersForNation] of byNation.entries()) {
      const nation = next.nations[nid];
      if (!nation || nation.isEliminated) continue;
      let troops = 0;
      let power = 0;
      const contributors: { fromId: string; sent: number }[] = [];

      for (const ord of ordersForNation) {
        const fromT = next.territories[ord.fromId];
        if (!fromT || fromT.ownerId !== nid) continue;
        const sendCount = Math.min(ord.troops, Math.max(0, fromT.troops - 1));
        if (sendCount <= 0) continue;
        fromT.troops -= sendCount;
        troops += sendCount;
        power += computeAttackPower(nation, sendCount, ord.isSeaCrossing, ord.fromId);
        contributors.push({ fromId: ord.fromId, sent: sendCount });
      }

      if (troops > 0) {
        contenders.push({ nationId: nid, troops, power, contributors });
      }
    }

    if (contenders.length === 0) continue;

    contenders.sort((a, b) => b.power - a.power);
    const winner = contenders[0];
    const winnerNation = next.nations[winner.nationId];
    if (!winnerNation) continue;

    toT.ownerId = winner.nationId;
    toT.fortLevel = 0;

    let survivors = winner.troops;
    if (contenders.length > 1) {
      const second = contenders[1];
      const ratio = second.power / Math.max(1, winner.power);
      survivors = Math.max(1, Math.round(winner.troops * (1 - ratio * 0.6)));
    }
    toT.troops = survivors;

    for (const c of contenders) {
      const cNation = next.nations[c.nationId];
      const won = c.nationId === winner.nationId;
      for (const contrib of c.contributors) {
        next.lastTurnBattles.push({
          id: `col-${c.nationId}-${contrib.fromId}-${toId}`,
          fromId: contrib.fromId,
          toId,
          attackerId: c.nationId,
          defenderId: 'UNCLAIMED',
          attackerTroops: contrib.sent,
          defenderTroops: 0,
          won,
          color: cNation?.color ?? '#fbbf24',
        });
      }
    }

    const tName = WORLD_MAP.byId[toId]?.name ?? toId;
    const involvesPlayer = contenders.some((c) => next.nations[c.nationId]?.isPlayer);
    if (involvesPlayer) {
      if (contenders.length === 1) {
        addEvent(
          next,
          'conquest',
          `${winnerNation.name} claimed the unclaimed province of ${tName} (${winner.troops} troops).`,
          [winner.nationId],
          toId
        );
      } else {
        addEvent(
          next,
          'conquest',
          `Frontier clash at ${tName}: ${winnerNation.name} outmatched rival expeditions and claimed the province.`,
          contenders.map((c) => c.nationId),
          toId
        );
      }
    }
  }

  // 2b. Resolve coordinated multi-province assaults per target province
  for (const grp of assaultGroups.values()) {
    const attackerId = grp[0].nationId;
    const toId = grp[0].toId;
    const toT = next.territories[toId];
    const attacker = next.nations[attackerId];
    const oldOwnerId = toT?.ownerId ?? null;
    const defender = oldOwnerId ? next.nations[oldOwnerId] : null;
    if (!toT || !oldOwnerId || !attacker || !defender) continue;
    if (oldOwnerId === attackerId) continue;
    if (!attacker.atWarWith.includes(defender.id)) continue;

    let totalTroopsSent = 0;
    let totalAtkPower = 0;
    const contributors: { fromId: string; sent: number }[] = [];

    for (const ord of grp) {
      const fromT = next.territories[ord.fromId];
      if (!fromT || fromT.ownerId !== attackerId) continue;
      const sendCount = Math.min(ord.troops, Math.max(0, fromT.troops - 1));
      if (sendCount <= 0) continue;
      fromT.troops -= sendCount;
      totalTroopsSent += sendCount;
      totalAtkPower += computeAttackPower(attacker, sendCount, ord.isSeaCrossing, ord.fromId);
      contributors.push({ fromId: ord.fromId, sent: sendCount });
    }

    if (totalTroopsSent <= 0) continue;

    const initialDefTroops = toT.troops;
    const defPower = computeDefensePower(defender, initialDefTroops, toT.fortLevel, defender.capitalId === toId, toId);
    const won = totalAtkPower > defPower;

    for (const c of contributors) {
      next.lastTurnBattles.push({
        id: `bat-${attackerId}-${c.fromId}-${toId}`,
        fromId: c.fromId,
        toId,
        attackerId: attacker.id,
        defenderId: defender.id,
        attackerTroops: c.sent,
        defenderTroops: initialDefTroops,
        won,
        color: attacker.color,
      });
    }

    const tName = WORLD_MAP.byId[toId]?.name ?? toId;

    if (won) {
      const ratio = defPower / Math.max(1, totalAtkPower);
      const survivors = Math.max(2, Math.round(totalTroopsSent * (1 - ratio * 0.72)));
      toT.ownerId = attacker.id;
      toT.troops = survivors;
      toT.fortLevel = Math.max(0, toT.fortLevel - 1);

      if (attacker.isPlayer || defender.isPlayer) {
        addEvent(
          next,
          'conquest',
          `Battle of ${tName}: ${attacker.name} (${totalTroopsSent}) defeated ${defender.name} (${initialDefTroops}) — Captured!`,
          [attacker.id, defender.id],
          toId
        );
      }

      const defRemaining = getNationTerritories(next, oldOwnerId);
      if (defRemaining.length === 0) {
        next.nations[oldOwnerId].isEliminated = true;
        next.nations[oldOwnerId].overlordId = null;
        addEvent(next, 'conquest', `${defender.name} has fallen and been annexed!`, [attacker.id, oldOwnerId], toId);
        for (const v of getVassalsOf(next, oldOwnerId)) {
          v.overlordId = null;
          v.syncColorWithOverlord = false;
          addEvent(next, 'vassal', `${v.name} became independent after the fall of ${defender.name}.`, [v.id]);
        }
      } else if (next.nations[oldOwnerId].capitalId === toId) {
        next.nations[oldOwnerId].capitalId = defRemaining[0].id;
        next.nations[oldOwnerId].stability = Math.max(30, next.nations[oldOwnerId].stability - 12);
      }
    } else {
      const ratio = totalAtkPower / Math.max(1, defPower);
      toT.troops = Math.max(1, Math.round(toT.troops * (1 - ratio * 0.65)));
      if (attacker.isPlayer || defender.isPlayer) {
        addEvent(
          next,
          'war',
          `Battle of ${tName}: ${defender.name} (${initialDefTroops}) repelled ${attacker.name} (${totalTroopsSent}).`,
          [attacker.id, defender.id],
          toId
        );
      }
    }
  }

  // 2c. Resolve Maritime & Naval Operations (Embark -> Sail -> Naval Combat -> Amphibious Disembark)
  const allNavalOrders: PendingNavalOrder[] = [...(next.pendingNavalOrders ?? []), ...ai.navalOrders];
  next.pendingNavalOrders = [];

  // (i) Embark troops onto docked ships
  for (const ord of allNavalOrders) {
    if (ord.kind !== 'embark') continue;
    const fromT = next.territories[ord.fromId];
    const zone = next.seaZones[ord.toId];
    const fleet = zone?.[ord.nationId];
    if (!fromT || fromT.ownerId !== ord.nationId || !fleet || fleet.ships <= 0) continue;
    const freeCap = Math.max(0, fleet.ships * SHIP_TRANSPORT_CAPACITY - fleet.embarkedTroops);
    const send = Math.min(ord.troops, Math.max(0, fromT.troops - 1), freeCap);
    if (send <= 0) continue;
    fromT.troops -= send;
    fleet.embarkedTroops += send;
  }

  // (ii) Sail fleets between adjacent sea zones
  for (const ord of allNavalOrders) {
    if (ord.kind !== 'sail') continue;
    const fromZone = next.seaZones[ord.fromId];
    const fleet = fromZone?.[ord.nationId];
    if (!fleet || fleet.ships <= 0) continue;
    if (!getSeaZoneNeighbors(ord.fromId).includes(ord.toId)) continue;
    const moveShips = Math.min(ord.ships, fleet.ships);
    if (moveShips <= 0) continue;
    const moveTroops = Math.min(ord.troops, fleet.embarkedTroops, moveShips * SHIP_TRANSPORT_CAPACITY);

    fleet.ships -= moveShips;
    fleet.embarkedTroops -= moveTroops;
    if (fleet.ships <= 0) delete fromZone[ord.nationId];

    if (!next.seaZones[ord.toId]) next.seaZones[ord.toId] = {};
    const dest = next.seaZones[ord.toId][ord.nationId] ?? { ships: 0, embarkedTroops: 0 };
    next.seaZones[ord.toId][ord.nationId] = {
      ships: dest.ships + moveShips,
      embarkedTroops: dest.embarkedTroops + moveTroops,
    };
  }

  // (iii) Resolve naval combat between warring fleets sharing a sea zone
  for (const [szId, zone] of Object.entries(next.seaZones)) {
    const nationIds = Object.keys(zone);
    if (nationIds.length < 2) continue;
    const szName = WORLD_MAP.seaZoneById[szId]?.name ?? szId;

    for (let i = 0; i < nationIds.length; i++) {
      for (let j = i + 1; j < nationIds.length; j++) {
        const idA = nationIds[i];
        const idB = nationIds[j];
        const fA = zone[idA];
        const fB = zone[idB];
        const nA = next.nations[idA];
        const nB = next.nations[idB];
        if (!fA || !fB || !nA || !nB) continue;
        if (!nA.atWarWith.includes(idB)) continue;

        const pA = computeNavalPower(nA, fA.ships);
        const pB = computeNavalPower(nB, fB.ships);
        const aWins = pA >= pB;
        const winId = aWins ? idA : idB;
        const loseId = aWins ? idB : idA;
        const winFleet = aWins ? fA : fB;
        const loseFleet = aWins ? fB : fA;
        const winNation = aWins ? nA : nB;
        const loseNation = aWins ? nB : nA;
        const ratio = Math.min(pA, pB) / Math.max(1, Math.max(pA, pB));

        const lostTroops = loseFleet.embarkedTroops;
        const sunkShips = loseFleet.ships;
        winFleet.ships = Math.max(1, Math.round(winFleet.ships * (1 - ratio * 0.65)));
        winFleet.embarkedTroops = Math.min(winFleet.embarkedTroops, winFleet.ships * SHIP_TRANSPORT_CAPACITY);
        delete zone[loseId];

        next.lastTurnNavalBattles?.push({
          id: `nbat-${szId}-${winId}-${loseId}`,
          fromId: szId,
          toId: szId,
          kind: 'naval_battle',
          attackerId: winId,
          defenderId: loseId,
          won: true,
          color: winNation.color,
        });

        if (winNation.isPlayer || loseNation.isPlayer) {
          addEvent(
            next,
            'war',
            `Naval Battle of ${szName}: ${winNation.name} sank ${loseNation.name}'s fleet (${sunkShips} ships${lostTroops > 0 ? `, ${lostTroops} troops lost` : ''}).`,
            [winId, loseId]
          );
        }
      }
    }
  }

  // (iv) Resolve amphibious disembarks, overseas colonization, and naval invasions
  for (const ord of allNavalOrders) {
    if (ord.kind !== 'disembark') continue;
    const zone = next.seaZones[ord.fromId];
    const fleet = zone?.[ord.nationId];
    const toT = next.territories[ord.toId];
    const attacker = next.nations[ord.nationId];
    if (!fleet || fleet.embarkedTroops <= 0 || !toT || !attacker) continue;
    const sendTroops = Math.min(ord.troops, fleet.embarkedTroops);
    if (sendTroops <= 0) continue;

    fleet.embarkedTroops -= sendTroops;
    const tName = WORLD_MAP.byId[ord.toId]?.name ?? ord.toId;

    if (toT.ownerId === ord.nationId) {
      toT.troops += sendTroops;
      continue;
    }

    if (toT.ownerId === null) {
      toT.ownerId = ord.nationId;
      toT.troops = sendTroops;
      toT.fortLevel = 0;
      if (attacker.isPlayer) {
        addEvent(
          next,
          'conquest',
          `Overseas Landing: ${attacker.name} landed ${sendTroops} troops and claimed ${tName}!`,
          [ord.nationId],
          ord.toId
        );
      }
      continue;
    }

    const oldOwnerId = toT.ownerId;
    const defender = next.nations[oldOwnerId];
    if (!defender || !attacker.atWarWith.includes(oldOwnerId)) continue;

    const bombardmentBonus = 1 + Math.min(0.3, fleet.ships * 0.05);
    const atkPower = computeAttackPower(attacker, sendTroops, true, ord.toId) * bombardmentBonus;
    const defPower = computeDefensePower(defender, toT.troops, toT.fortLevel, defender.capitalId === ord.toId, ord.toId);
    const won = atkPower > defPower;
    const initialDef = toT.troops;

    if (won) {
      const ratio = defPower / Math.max(1, atkPower);
      toT.ownerId = attacker.id;
      toT.troops = Math.max(2, Math.round(sendTroops * (1 - ratio * 0.72)));
      toT.fortLevel = Math.max(0, toT.fortLevel - 1);

      if (attacker.isPlayer || defender.isPlayer) {
        addEvent(
          next,
          'conquest',
          `Amphibious Assault on ${tName}: ${attacker.name} (${sendTroops} troops + ${fleet.ships} ships) captured the coast from ${defender.name} (${initialDef})!`,
          [attacker.id, oldOwnerId],
          ord.toId
        );
      }

      const defRemaining = getNationTerritories(next, oldOwnerId);
      if (defRemaining.length === 0) {
        next.nations[oldOwnerId].isEliminated = true;
        next.nations[oldOwnerId].overlordId = null;
        addEvent(next, 'conquest', `${defender.name} has fallen and been annexed!`, [attacker.id, oldOwnerId], ord.toId);
        for (const v of getVassalsOf(next, oldOwnerId)) {
          v.overlordId = null;
          v.syncColorWithOverlord = false;
          addEvent(next, 'vassal', `${v.name} became independent after the fall of ${defender.name}.`, [v.id]);
        }
      } else if (next.nations[oldOwnerId].capitalId === ord.toId) {
        next.nations[oldOwnerId].capitalId = defRemaining[0].id;
        next.nations[oldOwnerId].stability = Math.max(30, next.nations[oldOwnerId].stability - 12);
      }
    } else {
      const ratio = atkPower / Math.max(1, defPower);
      toT.troops = Math.max(1, Math.round(toT.troops * (1 - ratio * 0.6)));
      if (attacker.isPlayer || defender.isPlayer) {
        addEvent(
          next,
          'war',
          `Amphibious Assault on ${tName}: ${defender.name} (${initialDef}) repelled ${attacker.name}'s landing (${sendTroops}).`,
          [attacker.id, oldOwnerId],
          ord.toId
        );
      }
    }
  }

  // 3. Economy, manpower, natural garrison & vassal loyalty drift (O(P) ownership index)
  const ownershipIndex = buildOwnershipIndex(next);
  for (const nation of Object.values(next.nations)) {
    if (nation.isEliminated) continue;
    const owned = ownershipIndex.get(nation.id) ?? [];
    if (owned.length === 0) {
      nation.isEliminated = true;
      continue;
    }

    const econ = getNationEconomy(next, nation.id, ownershipIndex);
    nation.treasury = Math.max(0, nation.treasury + econ.netIncome);
    nation.manpower = Math.min(2400, nation.manpower + econ.manpowerGain);

    // Slight passive garrison reinforcement in capital if treasury healthy
    if (nation.capitalId && next.territories[nation.capitalId] && nation.manpower >= 4) {
      next.territories[nation.capitalId].troops += 2;
      nation.manpower -= 2;
    }

    // Vassal loyalty calculation
    if (nation.overlordId && next.nations[nation.overlordId] && !next.nations[nation.overlordId].isEliminated) {
      const overlord = next.nations[nation.overlordId];
      const ovGov = GOVERNMENTS[overlord.government];
      let drift = 0;
      if (nation.tributeRate <= 0.12) drift += 2;
      else if (nation.tributeRate >= 0.4) drift -= 4;
      else drift += 0.5;

      drift += ovGov.vassalLoyaltyBonus * 0.15;
      if (overlord.traits.includes('master_of_puppets')) drift += 2;

      const ovPower = Math.max(1, getNationEconomy(next, overlord.id, ownershipIndex).totalTroops);
      if (econ.totalTroops > ovPower * 0.9) drift -= 4;

      nation.loyalty = Math.max(0, Math.min(100, Math.round(nation.loyalty + drift)));

      if (nation.loyalty < 15 && !nation.isPlayer && Math.random() < 0.35) {
        addEvent(next, 'rebellion', `${nation.name} rebelled against ${overlord.name} and declared independence!`, [nation.id, overlord.id]);
        nation.overlordId = null;
        nation.syncColorWithOverlord = false;
        next = declareWar(next, nation.id, overlord.id);
      }
    }
  }

  next.turn += 1;
  return checkVictory(next);
}
