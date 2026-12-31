import type {
  FlagSpec,
  GameState,
  GovernmentId,
  Nation,
  NationCustomizationPatch,
  NukeStrikeEffect,
  PeaceConferenceTerms,
  PendingAirOrder,
  PendingNavalOrder,
  PendingOrder,
  RegionExchangeProposal,
  SeaZoneState,
  TechBranchId,
  TurnEvent,
  TurnHistoryEntry,
  VassalStance,
} from '../types/game';
import { GOVERNMENTS } from '../data/governments';
import { WORLD_MAP, getAllNeighbors, getSeaZoneNeighbors, isSeaCrossing } from '../data/worldMap';
import { deriveVassalColor } from '../data/scenarios';
import { FORMABLE_NATIONS, getFormableProgress } from '../data/formables';
import {
  findMatchingHistoricalRebellion,
  getCurrentYear,
  getHistoricalCivilWarName,
  matchesRebellionProvince,
} from '../data/historicalRebellions';
import { computeSupplyMap, findNextStepToward, reconstructOwnersAtTurn } from './supply';
import {
  TERRAIN_DEFS,
  buildOwnershipIndex,
  canBuildNukes,
  formatGameDate,
  getAirbaseBuildCost,
  getAirbaseCapacity,
  getAircraftBuildCost,
  getAirRange,
  getArmorCost,
  getBecomeVassalAcceptance,
  getBranchUpgradeCost,
  getCanonicalWarKey,
  getMarineCost,
  getMilitaryAccessAcceptance,
  getNationEconomy,
  getNationTerritories,
  getNukeCost,
  getPeaceConferenceBudget,
  getPeaceTermsAcceptance,
  getProvinceWarScoreCost,
  getRecruitCost,
  getRegionExchangeAcceptance,
  getShipBuildCost,
  getShipTransportCapacity,
  getTechBranches,
  getTechUpgradeCost,
  getTotalControlledTerritories,
  getUltimatumAcceptance,
  getVassalizationAcceptance,
  getVassalsOf,
  hasMilitaryAccess,
  isInAirRange,
} from './selectors';
import { computeAiDecisions } from './aiEngine';

export const SHIP_TRANSPORT_CAPACITY = 10;
export const SUPPRESS_REBELS_GOLD = 25;
export const SUPPRESS_REBELS_MP = 5;
export const FUND_REBELS_COST = 95;
export const SUBVERT_VASSAL_COST = 80;

function cloneState(state: GameState): GameState {
  const clonedSeaZones: Record<string, SeaZoneState | null> = {};
  for (const [szId, occupant] of Object.entries(state.seaZones ?? {})) {
    clonedSeaZones[szId] = occupant ? { ...occupant } : null;
  }
  return {
    ...state,
    territories: Object.fromEntries(
      Object.entries(state.territories).map(([k, v]) => [
        k,
        {
          ...v,
          stationedArmies: v.stationedArmies ? { ...v.stationedArmies } : undefined,
        },
      ])
    ),
    nations: Object.fromEntries(
      Object.entries(state.nations).map(([k, v]) => [
        k,
        {
          ...v,
          traits: [...v.traits],
          allies: [...v.allies],
          atWarWith: [...v.atWarWith],
          tradePacts: [...v.tradePacts],
          militaryAccess: [...(v.militaryAccess ?? [])],
          truces: { ...v.truces },
          relations: { ...v.relations },
          techBranches: v.techBranches ? { ...v.techBranches } : undefined,
          reparations: v.reparations ? v.reparations.map((r) => ({ ...r })) : [],
          formedIds: v.formedIds ? [...v.formedIds] : [],
        },
      ])
    ),
    pendingOrders: state.pendingOrders.map((o) => ({ ...o })),
    lastTurnBattles: [...state.lastTurnBattles],
    seaZones: clonedSeaZones,
    pendingNavalOrders: (state.pendingNavalOrders ?? []).map((o) => ({ ...o })),
    lastTurnNavalBattles: [...(state.lastTurnNavalBattles ?? [])],
    pendingAirOrders: (state.pendingAirOrders ?? []).map((o) => ({ ...o })),
    lastTurnAirBattles: [...(state.lastTurnAirBattles ?? [])],
    incomingOffers: (state.incomingOffers ?? []).map((off) => ({
      ...off,
      exchange: off.exchange
        ? {
            ...off.exchange,
            giveTerritoryIds: [...off.exchange.giveTerritoryIds],
            receiveTerritoryIds: [...off.exchange.receiveTerritoryIds],
          }
        : undefined,
    })),
    warScores: { ...(state.warScores ?? {}) },
    history: [...(state.history ?? [])],
    lastTurnNukes: [...(state.lastTurnNukes ?? [])],
    events: [...state.events],
  };
}

function adjustWarScore(state: GameState, winnerId: string, loserId: string, delta: number): void {
  if (!winnerId || !loserId || winnerId === loserId) return;
  if (!state.warScores) state.warScores = {};
  const key = getCanonicalWarKey(winnerId, loserId);
  const sign = winnerId < loserId ? 1 : -1;
  const cur = state.warScores[key] ?? 0;
  state.warScores[key] = Math.max(-100, Math.min(100, cur + sign * delta));
}

function ensureMilitaryAccess(state: GameState, idA: string, idB: string): void {
  const a = state.nations[idA];
  const b = state.nations[idB];
  if (!a || !b || idA === idB) return;
  if (!a.militaryAccess) a.militaryAccess = [];
  if (!b.militaryAccess) b.militaryAccess = [];
  if (!a.militaryAccess.includes(idB)) a.militaryAccess.push(idB);
  if (!b.militaryAccess.includes(idA)) b.militaryAccess.push(idA);
}

function repatriateStationedArmies(state: GameState, armyOwnerId: string, hostId: string): number {
  const owner = state.nations[armyOwnerId];
  if (!owner) return 0;
  let returned = 0;
  for (const t of Object.values(state.territories)) {
    if (t.ownerId !== hostId) continue;
    const count = t.stationedArmies?.[armyOwnerId] ?? 0;
    if (count > 0) {
      returned += count;
      delete t.stationedArmies![armyOwnerId];
      if (Object.keys(t.stationedArmies!).length === 0) t.stationedArmies = undefined;
    }
  }
  if (returned > 0) {
    const destId =
      owner.capitalId && state.territories[owner.capitalId]?.ownerId === armyOwnerId
        ? owner.capitalId
        : Object.values(state.territories).find((t) => t.ownerId === armyOwnerId)?.id;
    if (destId && state.territories[destId]) {
      state.territories[destId].troops += returned;
    } else {
      owner.manpower += returned;
    }
  }
  // Drop pending orders originating from or entering host territory
  state.pendingOrders = state.pendingOrders.filter((o) => {
    if (o.nationId !== armyOwnerId) return true;
    const fromOwner = state.territories[o.fromId]?.ownerId;
    return fromOwner !== hostId;
  });
  return returned;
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
  kind: 'economy' | 'barracks' | 'fort' | 'airbase'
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
  } else if (kind === 'airbase') {
    const curLv = t.airbaseLevel ?? 0;
    if (curLv >= 3) return state;
    cost = getAirbaseBuildCost(nation, curLv);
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
  else if (kind === 'airbase') {
    next.territories[territoryId].airbaseLevel = (next.territories[territoryId].airbaseLevel ?? 0) + 1;
    if (nation.isPlayer) {
      addEvent(
        next,
        'economy',
        `Constructed Airbase Lv.${next.territories[territoryId].airbaseLevel} in ${WORLD_MAP.byId[territoryId]?.name ?? territoryId}.`,
        [nation.id],
        territoryId
      );
    }
  } else next.territories[territoryId].fortLevel += 1;
  return next;
}

export function buildAircraft(state: GameState, territoryId: string, count: number): GameState {
  const t = state.territories[territoryId];
  if (!t || !t.ownerId || count <= 0) return state;
  if ((t.airbaseLevel ?? 0) <= 0) return state;
  const nation = state.nations[t.ownerId];
  if (!nation || nation.isEliminated) return state;

  const cap = getAirbaseCapacity(t);
  const cur = t.aircraft ?? 0;
  const actual = Math.min(count, Math.max(0, cap - cur));
  if (actual <= 0) return state;

  const { gold, manpower } = getAircraftBuildCost(nation, actual);
  if (nation.treasury < gold || nation.manpower < manpower) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= gold;
  next.nations[nation.id].manpower -= manpower;
  next.territories[territoryId].aircraft = cur + actual;
  if (nation.isPlayer) {
    addEvent(
      next,
      'economy',
      `Deployed ${actual} aircraft squadron${actual > 1 ? 's' : ''} at ${WORLD_MAP.byId[territoryId]?.name ?? territoryId}.`,
      [nation.id],
      territoryId
    );
  }
  return next;
}

export function queueAirOrder(
  state: GameState,
  order: Omit<PendingAirOrder, 'id'>
): GameState {
  const fromT = state.territories[order.fromId];
  const toT = state.territories[order.toId];
  const nation = state.nations[order.nationId];
  if (!fromT || !toT || !nation || nation.isEliminated || fromT.ownerId !== order.nationId) return state;
  if (!isInAirRange(order.fromId, order.toId, nation)) return state;

  const alreadyQueued = (state.pendingAirOrders ?? [])
    .filter((o) => o.nationId === order.nationId && o.fromId === order.fromId)
    .reduce((acc, o) => acc + o.aircraft, 0);
  const available = Math.max(0, (fromT.aircraft ?? 0) - alreadyQueued);
  let aircraft = Math.min(order.aircraft, available);
  if (aircraft <= 0) return state;

  const targetOwner = toT.ownerId;
  if (order.kind === 'rebase') {
    if (!targetOwner || (targetOwner !== order.nationId && !hasMilitaryAccess(state, order.nationId, targetOwner))) {
      return state;
    }
    if ((toT.airbaseLevel ?? 0) <= 0) return state;
    const incomingRebase = (state.pendingAirOrders ?? [])
      .filter((o) => o.kind === 'rebase' && o.toId === order.toId)
      .reduce((acc, o) => acc + o.aircraft, 0);
    const freeSlots = Math.max(0, getAirbaseCapacity(toT) - (toT.aircraft ?? 0) - incomingRebase);
    aircraft = Math.min(aircraft, freeSlots);
    if (aircraft <= 0) return state;
  }

  let next = cloneState(state);
  if (order.kind === 'cas' || order.kind === 'strat_bomb') {
    if (!targetOwner) return state;
    if (targetOwner !== order.nationId) {
      if (hasMilitaryAccess(next, order.nationId, targetOwner) || next.nations[order.nationId].allies.includes(targetOwner)) {
        return state;
      }
      if (!next.nations[order.nationId].atWarWith.includes(targetOwner)) {
        next = declareWar(next, order.nationId, targetOwner);
      }
    }
  }

  if (!next.pendingAirOrders) next.pendingAirOrders = [];
  next.pendingAirOrders.push({
    id: `air-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nationId: order.nationId,
    kind: order.kind,
    fromId: order.fromId,
    toId: order.toId,
    aircraft,
  });
  return next;
}

export function cancelAirOrder(state: GameState, orderId: string): GameState {
  const next = cloneState(state);
  next.pendingAirOrders = (next.pendingAirOrders ?? []).filter((o) => o.id !== orderId);
  return next;
}

function evacuateCapturedAircraft(state: GameState, territoryId: string, oldOwnerId: string, lossFactor = 0.5): void {
  const t = state.territories[territoryId];
  const count = t?.aircraft ?? 0;
  if (!t || count <= 0) return;
  t.aircraft = 0;

  const survivors = Math.floor(count * (1 - lossFactor));
  if (survivors <= 0) return;

  const fallbackAirbase = Object.values(state.territories).find(
    (other) =>
      other.id !== territoryId &&
      other.ownerId === oldOwnerId &&
      (other.airbaseLevel ?? 0) > 0 &&
      (other.aircraft ?? 0) < getAirbaseCapacity(other)
  );
  if (fallbackAirbase) {
    const free = getAirbaseCapacity(fallbackAirbase) - (fallbackAirbase.aircraft ?? 0);
    fallbackAirbase.aircraft = (fallbackAirbase.aircraft ?? 0) + Math.min(survivors, free);
  }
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

export function upgradeTechBranch(state: GameState, nationId: string, branch: TechBranchId): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.isEliminated) return state;
  const branches = getTechBranches(nation);
  if (branches[branch] >= 5) return state;
  const cost = getBranchUpgradeCost(nation, branch);
  if (nation.treasury < cost) return state;

  const next = cloneState(state);
  const target = next.nations[nationId];
  target.treasury -= cost;
  const nb = { ...getTechBranches(target) };
  nb[branch] = Math.min(5, nb[branch] + 1);
  target.techBranches = nb;
  target.techLevel = Math.min(8, Math.max(target.techLevel, Math.round((nb.land + nb.naval + nb.air + nb.industry) / 2)));
  const labels: Record<TechBranchId, string> = {
    land: 'Land Doctrine',
    naval: 'Naval Engineering',
    air: 'Aviation & Radar',
    industry: 'Industry & Logistics',
  };
  addEvent(next, 'economy', `${nation.name} advanced ${labels[branch]} to Lv.${nb[branch]}.`, [nationId]);
  return next;
}

export function recruitSpecialUnit(
  state: GameState,
  territoryId: string,
  kind: 'armor' | 'marines',
  count: number
): GameState {
  const t = state.territories[territoryId];
  const st = WORLD_MAP.byId[territoryId];
  if (!t || !t.ownerId || !st || count <= 0) return state;
  const nation = state.nations[t.ownerId];
  if (!nation || nation.isEliminated) return state;

  const branches = getTechBranches(nation);
  if (kind === 'armor' && branches.land < 2) return state;
  if (kind === 'marines' && (branches.naval < 2 || st.adjacentSeaZones.length === 0)) return state;

  const cost = kind === 'armor' ? getArmorCost(nation, count) : getMarineCost(nation, count);
  if (nation.treasury < cost.gold || nation.manpower < cost.manpower) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= cost.gold;
  next.nations[nation.id].manpower -= cost.manpower;
  next.territories[territoryId].troops += count;
  if (kind === 'armor') next.territories[territoryId].armor = (next.territories[territoryId].armor ?? 0) + count;
  else next.territories[territoryId].marines = (next.territories[territoryId].marines ?? 0) + count;

  if (nation.isPlayer) {
    addEvent(
      next,
      'economy',
      `Deployed ${count} ${kind === 'armor' ? 'Armored' : 'Marine'} regiment${count > 1 ? 's' : ''} in ${st.name}.`,
      [nation.id],
      territoryId
    );
  }
  return next;
}

export function buildNuke(state: GameState, nationId: string): GameState {
  const nation = state.nations[nationId];
  if (!nation || nation.isEliminated) return state;
  if (!canBuildNukes(state, nation)) return state;
  if ((nation.nukes ?? 0) >= 5) return state;
  const cost = getNukeCost(nation);
  if (nation.treasury < cost) return state;

  const next = cloneState(state);
  next.nations[nationId].treasury -= cost;
  next.nations[nationId].nukes = (next.nations[nationId].nukes ?? 0) + 1;
  addEvent(next, 'system', `${nation.name} completed a nuclear warhead (Stockpile: ${next.nations[nationId].nukes}).`, [nationId]);
  return next;
}

export function launchNuke(state: GameState, attackerId: string, targetTerritoryId: string): { state: GameState; ok: boolean; message: string } {
  const attacker = state.nations[attackerId];
  const targetT = state.territories[targetTerritoryId];
  if (!attacker || !targetT || !targetT.ownerId || attacker.isEliminated) {
    return { state, ok: false, message: 'Invalid nuclear target.' };
  }
  if ((attacker.nukes ?? 0) <= 0) {
    return { state, ok: false, message: 'No nuclear warheads in stockpile.' };
  }
  const targetOwnerId = targetT.ownerId;
  if (targetOwnerId === attackerId || !attacker.atWarWith.includes(targetOwnerId)) {
    return { state, ok: false, message: 'You must be at war with the target nation.' };
  }

  // Range check: owned airbase within 1.5x air range, or ICBM global range from 1962+
  const hasAirbaseInRange =
    state.startYear >= 1962 ||
    Object.values(state.territories).some(
      (t) =>
        t.ownerId === attackerId &&
        (t.airbaseLevel ?? 0) > 0 &&
        (() => {
          const a = WORLD_MAP.byId[t.id]?.centroid;
          const b = WORLD_MAP.byId[targetTerritoryId]?.centroid;
          if (!a || !b) return false;
          const dx = Math.min(Math.abs(a[0] - b[0]), 1600 - Math.abs(a[0] - b[0]));
          const dy = a[1] - b[1];
          return Math.hypot(dx, dy) <= getAirRange(attacker) * 1.5;
        })()
    );
  if (!hasAirbaseInRange) {
    return { state, ok: false, message: 'Target is out of nuclear delivery range.' };
  }

  const next = cloneState(state);
  const atk = next.nations[attackerId];
  const def = next.nations[targetOwnerId];
  const t = next.territories[targetTerritoryId];
  const tName = WORLD_MAP.byId[targetTerritoryId]?.name ?? targetTerritoryId;

  atk.nukes = Math.max(0, (atk.nukes ?? 0) - 1);
  atk.stability = Math.max(15, atk.stability - 4);
  for (const other of Object.values(next.nations)) {
    if (other.id !== attackerId && !other.isEliminated) {
      other.relations[attackerId] = Math.max(-100, (other.relations[attackerId] ?? 0) - 15);
    }
  }

  const lostTroops = Math.round(t.troops * 0.65);
  t.troops = Math.max(1, t.troops - lostTroops);
  t.armor = Math.floor((t.armor ?? 0) * 0.35);
  t.marines = Math.floor((t.marines ?? 0) * 0.35);
  t.fortLevel = 0;
  t.airbaseLevel = 0;
  t.aircraft = 0;
  t.economy = Math.max(1, Math.floor(t.economy * 0.5));
  t.unrest = Math.min(100, (t.unrest ?? 0) + 40);
  if (def) def.stability = Math.max(10, def.stability - 8);

  adjustWarScore(next, attackerId, targetOwnerId, 18);
  const eff: NukeStrikeEffect = {
    id: `nuke-${next.turn}-${targetTerritoryId}-${Date.now()}`,
    toId: targetTerritoryId,
    attackerId,
    turn: next.turn,
  };
  next.lastTurnNukes = [...(next.lastTurnNukes ?? []), eff];

  addEvent(
    next,
    'war',
    `NUCLEAR STRIKE on ${tName}! ${atk.name} devastated ${def?.name ?? targetOwnerId} (-${lostTroops} troops, economy halved).`,
    [attackerId, targetOwnerId],
    targetTerritoryId
  );
  return { state: next, ok: true, message: `Nuclear strike hit ${tName} (-${lostTroops} troops)!` };
}

export function suppressRebels(state: GameState, territoryId: string): GameState {
  const t = state.territories[territoryId];
  if (!t || !t.ownerId || (t.unrest ?? 0) <= 0) return state;
  const nation = state.nations[t.ownerId];
  if (!nation || nation.treasury < SUPPRESS_REBELS_GOLD || nation.manpower < SUPPRESS_REBELS_MP) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= SUPPRESS_REBELS_GOLD;
  next.nations[nation.id].manpower -= SUPPRESS_REBELS_MP;
  next.territories[territoryId].unrest = Math.max(0, (next.territories[territoryId].unrest ?? 0) - 35);
  return next;
}

export function formNation(state: GameState, nationId: string, formableId: string): { state: GameState; ok: boolean; message: string } {
  const def = FORMABLE_NATIONS.find((f) => f.id === formableId);
  const nation = state.nations[nationId];
  if (!def || !nation || nation.isEliminated) return { state, ok: false, message: 'Invalid formable nation.' };
  const prog = getFormableProgress(state, nationId, def);
  if (!prog.eligible) {
    return {
      state,
      ok: false,
      message: prog.alreadyFormed
        ? `Already proclaimed ${def.name}.`
        : `Need ${prog.neededCount} required provinces (${prog.ownedCount}/${prog.neededCount}).`,
    };
  }

  const next = cloneState(state);
  const n = next.nations[nationId];
  n.name = def.name;
  n.color = def.color;
  n.flag = def.flag;
  n.government = def.government;
  n.motto = def.motto;
  n.treasury += def.bonusTreasury;
  n.stability = Math.min(100, n.stability + def.bonusStability);
  n.formedIds = [...(n.formedIds ?? []), def.id];

  // Sync vassal colors if synced
  getVassalsOf(next, nationId).forEach((v, idx) => {
    if (v.syncColorWithOverlord) next.nations[v.id].color = deriveVassalColor(def.color, idx);
  });

  // Calm unrest & core owned territories
  for (const t of Object.values(next.territories)) {
    if (t.ownerId === nationId) {
      t.unrest = 0;
      t.coreNationId = nationId;
    }
  }

  addEvent(
    next,
    'system',
    `PROCLAMATION: ${nation.name} united the realm and formed ${def.name}! (+${def.bonusTreasury}g, +${def.bonusStability}% Stability)`,
    [nationId],
    n.capitalId ?? undefined
  );
  return { state: next, ok: true, message: `Proclaimed ${def.name}!` };
}

export function setRallyPoint(state: GameState, nationId: string, territoryId: string | null): GameState {
  const nation = state.nations[nationId];
  if (!nation) return state;
  if (territoryId !== null && state.territories[territoryId]?.ownerId !== nationId) return state;
  const next = cloneState(state);
  next.nations[nationId].rallyPointId = territoryId;
  return next;
}

export function toggleProvinceAutoMarch(state: GameState, territoryId: string): GameState {
  const t = state.territories[territoryId];
  if (!t || !t.ownerId) return state;
  const next = cloneState(state);
  next.territories[territoryId].autoMarchToRally = !next.territories[territoryId].autoMarchToRally;
  return next;
}

export function enableAllRearAutoMarch(state: GameState, nationId: string): GameState {
  const nation = state.nations[nationId];
  if (!nation) return state;
  const next = cloneState(state);
  for (const t of Object.values(next.territories)) {
    if (t.ownerId !== nationId) continue;
    if (t.id === nation.rallyPointId) {
      t.autoMarchToRally = false;
      continue;
    }
    const isBorder = getAllNeighbors(t.id).some((nid) => next.territories[nid]?.ownerId !== nationId);
    t.autoMarchToRally = !isBorder;
  }
  return next;
}

export function setObserverMode(state: GameState, enabled: boolean): GameState {
  const next = cloneState(state);
  next.observerMode = enabled;
  return next;
}

export function sendUltimatum(
  state: GameState,
  actorId: string,
  targetId: string,
  kind: 'ceding' | 'vassal',
  territoryIds: string[] = []
): { state: GameState; accepted: boolean; reason: string } {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.isEliminated || target.isEliminated || actorId === targetId) {
    return { state, accepted: false, reason: 'Invalid ultimatum.' };
  }
  const validTerrs = territoryIds.filter(
    (tid) => state.territories[tid]?.ownerId === targetId && tid !== target.capitalId
  );
  if (kind === 'ceding' && validTerrs.length === 0) {
    return { state, accepted: false, reason: 'Cannot demand enemy capital or unowned province.' };
  }
  const check = getUltimatumAcceptance(state, actorId, targetId, kind, validTerrs);
  if (check.accepted) {
    const next = cloneState(state);
    if (kind === 'ceding') {
      for (const tid of validTerrs) {
        transferProvincePeacefully(next, tid, actorId);
        next.territories[tid].unrest = Math.min(100, (next.territories[tid].unrest ?? 0) + 25);
      }
      addEvent(
        next,
        'conquest',
        `Ultimatum Accepted: ${target.name} peacefully ceded ${validTerrs.map((id) => WORLD_MAP.byId[id]?.name ?? id).join(', ')} to ${actor.name}!`,
        [actorId, targetId],
        validTerrs[0]
      );
      return { state: next, accepted: true, reason: `${target.name} yielded and ceded the territory!` };
    }
    const t = next.nations[targetId];
    t.overlordId = actorId;
    t.tributeRate = 0.25;
    t.loyalty = 55;
    t.vassalStance = 'supportive';
    t.allies = [];
    ensureMilitaryAccess(next, actorId, targetId);
    addEvent(next, 'vassal', `Ultimatum Accepted: ${target.name} submitted as a vassal of ${actor.name}!`, [actorId, targetId]);
    return { state: next, accepted: true, reason: `${target.name} submitted as your vassal!` };
  }

  // Refusal triggers immediate war!
  const warState = declareWar(state, actorId, targetId);
  addEvent(
    warState,
    'war',
    `Ultimatum Rejected: ${target.name} refused ${actor.name}'s demand — WAR!`,
    [actorId, targetId]
  );
  return { state: warState, accepted: false, reason: `${target.name} refused your ultimatum — war declared!` };
}

export function fundRebels(
  state: GameState,
  actorId: string,
  targetTerritoryId: string
): { state: GameState; ok: boolean; message: string } {
  const actor = state.nations[actorId];
  const t = state.territories[targetTerritoryId];
  if (!actor || !t || !t.ownerId || t.ownerId === actorId) {
    return { state, ok: false, message: 'Select a foreign province.' };
  }
  if (actor.treasury < FUND_REBELS_COST) {
    return { state, ok: false, message: `Need ${FUND_REBELS_COST}g to fund rebels.` };
  }
  if (t.lastRebelFundTurn !== undefined && state.turn - t.lastRebelFundTurn < 3) {
    return { state, ok: false, message: 'Rebels in this province were recently funded (wait 3 turns).' };
  }

  const next = cloneState(state);
  const ownerId = t.ownerId;
  next.nations[actorId].treasury -= FUND_REBELS_COST;
  next.territories[targetTerritoryId].unrest = Math.min(100, (next.territories[targetTerritoryId].unrest ?? 0) + 38);
  next.territories[targetTerritoryId].lastRebelFundTurn = next.turn;

  const tName = WORLD_MAP.byId[targetTerritoryId]?.name ?? targetTerritoryId;
  const caught = Math.random() < 0.3;
  if (caught && next.nations[ownerId]) {
    next.nations[ownerId].relations[actorId] = Math.max(-100, (next.nations[ownerId].relations[actorId] ?? 0) - 25);
    addEvent(next, 'rebellion', `${next.nations[ownerId].name} uncovered ${actor.name} funding separatists in ${tName}!`, [actorId, ownerId], targetTerritoryId);
    return { state: next, ok: true, message: `Rebels funded in ${tName} (+38% unrest), but agents were spotted (-25 rel)!` };
  }
  addEvent(next, 'rebellion', `Covert agents sparked unrest in ${tName} (+38% unrest).`, [actorId], targetTerritoryId);
  return { state: next, ok: true, message: `Secretly funded rebels in ${tName} (+38% unrest)!` };
}

export function subvertVassal(
  state: GameState,
  actorId: string,
  vassalId: string
): { state: GameState; ok: boolean; message: string } {
  const actor = state.nations[actorId];
  const vassal = state.nations[vassalId];
  if (!actor || !vassal || !vassal.overlordId || vassal.overlordId === actorId) {
    return { state, ok: false, message: 'Target is not a foreign vassal.' };
  }
  if (actor.treasury < SUBVERT_VASSAL_COST) {
    return { state, ok: false, message: `Need ${SUBVERT_VASSAL_COST}g to subvert loyalty.` };
  }
  const next = cloneState(state);
  const overlordId = vassal.overlordId;
  next.nations[actorId].treasury -= SUBVERT_VASSAL_COST;
  next.nations[vassalId].loyalty = Math.max(0, next.nations[vassalId].loyalty - 22);
  if (next.nations[overlordId]) {
    next.nations[overlordId].relations[actorId] = Math.max(-100, (next.nations[overlordId].relations[actorId] ?? 0) - 15);
  }
  addEvent(next, 'rebellion', `${actor.name} subverted loyalty in ${vassal.name} (-22 loyalty)!`, [actorId, vassalId, overlordId]);
  return { state: next, ok: true, message: `Subverted ${vassal.name} (loyalty now ${next.nations[vassalId].loyalty}%).` };
}

export function proposePeaceConference(
  state: GameState,
  proposerId: string,
  targetId: string,
  terms: PeaceConferenceTerms
): { state: GameState; accepted: boolean; summary: string } {
  const proposer = state.nations[proposerId];
  const target = state.nations[targetId];
  if (!proposer || !target || !proposer.atWarWith.includes(targetId)) {
    return { state, accepted: false, summary: 'Nations are not at war.' };
  }

  const { budget, canWhitePeace } = getPeaceConferenceBudget(state, proposerId, targetId);
  const annexIds = Array.from(new Set(terms.annexTerritoryIds)).filter(
    (id) => state.territories[id]?.ownerId === targetId && id !== target.capitalId
  );
  const puppetIds = Array.from(new Set(terms.puppetTerritoryIds)).filter(
    (id) => state.territories[id]?.ownerId === targetId && id !== target.capitalId && !annexIds.includes(id)
  );
  const libIds = Array.from(new Set(terms.liberateNationIds)).filter(
    (nid) => nid !== targetId && nid !== proposerId && state.nations[nid]?.isEliminated
  );
  const targetTerrCount = getNationTerritories(state, targetId).length;
  const goldDemand = Math.max(0, Math.min(target.treasury, Math.round(terms.immediateGold)));

  let totalCost = 0;
  for (const id of annexIds) totalCost += getProvinceWarScoreCost(state, id);
  for (const id of puppetIds) totalCost += Math.round(getProvinceWarScoreCost(state, id) * 0.75);
  totalCost += libIds.length * 14;
  if (terms.demandReparations) totalCost += 16;
  totalCost += Math.ceil(goldDemand / 18);
  if (terms.forceVassal) totalCost += Math.min(85, 30 + targetTerrCount * 4);

  const isEmpty = totalCost === 0;
  if (isEmpty && !canWhitePeace) {
    return { state, accepted: false, summary: 'Warscore too low even for White Peace.' };
  }
  if (!isEmpty && totalCost > budget) {
    return { state, accepted: false, summary: `Demands (${totalCost}) exceed Warscore budget (${budget}).` };
  }

  const next = cloneState(state);
  const p = next.nations[proposerId];
  const t = next.nations[targetId];

  // End wars & clear warscore
  p.atWarWith = p.atWarWith.filter((id) => id !== targetId);
  t.atWarWith = t.atWarWith.filter((id) => id !== proposerId);
  p.truces[targetId] = next.turn + 6;
  t.truces[proposerId] = next.turn + 6;
  if (next.warScores) delete next.warScores[getCanonicalWarKey(proposerId, targetId)];

  for (const v of getVassalsOf(next, proposerId)) {
    v.atWarWith = v.atWarWith.filter((id) => id !== targetId);
    t.atWarWith = t.atWarWith.filter((id) => id !== v.id);
  }
  for (const v of getVassalsOf(next, targetId)) {
    v.atWarWith = v.atWarWith.filter((id) => id !== proposerId);
    p.atWarWith = p.atWarWith.filter((id) => id !== v.id);
  }
  next.pendingOrders = next.pendingOrders.filter(
    (o) =>
      !(o.nationId === proposerId && next.territories[o.toId]?.ownerId === targetId) &&
      !(o.nationId === targetId && next.territories[o.toId]?.ownerId === proposerId)
  );

  const parts: string[] = [];

  // Annex provinces
  for (const id of annexIds) {
    transferProvincePeacefully(next, id, proposerId);
    next.territories[id].unrest = Math.min(100, (next.territories[id].unrest ?? 0) + 25);
  }
  if (annexIds.length > 0) parts.push(`annexed ${annexIds.length} prov`);

  // Liberate eliminated core nations
  for (const libId of libIds) {
    const lib = next.nations[libId];
    if (!lib) continue;
    const coreProvs = Object.values(next.territories).filter(
      (tr) => tr.ownerId === targetId && tr.coreNationId === libId && tr.id !== t.capitalId
    );
    if (coreProvs.length === 0) continue;
    lib.isEliminated = false;
    lib.overlordId = null;
    lib.stability = 75;
    lib.capitalId = coreProvs[0].id;
    if (!lib.allies.includes(proposerId)) lib.allies.push(proposerId);
    if (!p.allies.includes(libId)) p.allies.push(libId);
    for (const cp of coreProvs) {
      transferProvincePeacefully(next, cp.id, libId);
      cp.unrest = 0;
    }
    parts.push(`liberated ${lib.name}`);
  }

  // Carve puppet vassal
  if (puppetIds.length > 0) {
    const puppetId = `PUP_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
    const firstStat = WORLD_MAP.byId[puppetIds[0]];
    const puppetName = (terms.puppetName ?? '').trim() || `Protectorate of ${firstStat?.name ?? 'Treaty Zone'}`;
    const puppetColor = deriveVassalColor(p.color, getVassalsOf(next, proposerId).length);
    const puppetNation: Nation = {
      id: puppetId,
      name: puppetName,
      color: puppetColor,
      flag: { kind: 'niemela', id: firstStat?.regionFlagId ?? firstStat?.countryIso2 ?? 'UN', name: puppetName },
      government: 'republic',
      motto: `Treaty Puppet of ${p.name}`,
      traits: [],
      capitalId: puppetIds[0],
      treasury: 140,
      manpower: 90,
      techLevel: Math.max(1, p.techLevel - 1),
      techBranches: { ...getTechBranches(p) },
      stability: 78,
      warExhaustion: 0,
      nukes: 0,
      reparations: [],
      formedIds: [],
      isPlayer: false,
      isEliminated: false,
      overlordId: proposerId,
      tributeRate: 0.25,
      loyalty: 75,
      vassalStance: 'supportive',
      syncColorWithOverlord: true,
      allies: [],
      atWarWith: [],
      truces: {},
      tradePacts: [proposerId],
      militaryAccess: [proposerId],
      relations: { [proposerId]: 70 },
      aiPersonality: 'defensive',
    };
    next.nations[puppetId] = puppetNation;
    ensureMilitaryAccess(next, proposerId, puppetId);
    for (const id of puppetIds) {
      transferProvincePeacefully(next, id, puppetId);
      next.territories[id].unrest = 10;
    }
    parts.push(`created puppet ${puppetName}`);
  }

  if (goldDemand > 0) {
    const pay = Math.min(t.treasury, goldDemand);
    t.treasury -= pay;
    p.treasury += pay;
    parts.push(`${pay}g indemnity`);
  }

  if (terms.demandReparations) {
    t.reparations = [...(t.reparations ?? []), { toNationId: proposerId, rate: 0.2, untilTurn: next.turn + 10 }];
    parts.push('10-turn reparations (20%)');
  }

  if (terms.forceVassal) {
    t.overlordId = proposerId;
    t.tributeRate = 0.25;
    t.loyalty = 55;
    t.vassalStance = 'supportive';
    t.allies = [];
    ensureMilitaryAccess(next, proposerId, targetId);
    for (const tv of getVassalsOf(next, targetId)) {
      tv.overlordId = proposerId;
      tv.loyalty = 65;
      ensureMilitaryAccess(next, proposerId, tv.id);
    }
    parts.push('forced vassalization');
  }

  const summary =
    parts.length > 0
      ? `Peace Treaty Signed: ${p.name} imposed (${parts.join(', ')}) on ${t.name}.`
      : `${p.name} and ${t.name} signed a White Peace (6-turn truce).`;
  addEvent(next, 'peace', summary, [proposerId, targetId]);
  return { state: checkVictory(next), accepted: true, summary };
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

  // Blockade check: cannot launch ships if a foreign fleet controls the sea zone
  const occupant = state.seaZones[seaZoneId];
  if (occupant && occupant.ownerId !== nation.id) return state;

  const { gold, manpower } = getShipBuildCost(nation, count);
  if (nation.treasury < gold || nation.manpower < manpower) return state;

  const next = cloneState(state);
  next.nations[nation.id].treasury -= gold;
  next.nations[nation.id].manpower -= manpower;
  const existing = next.seaZones[seaZoneId];
  next.seaZones[seaZoneId] = {
    ownerId: nation.id,
    ships: (existing?.ownerId === nation.id ? existing.ships : 0) + count,
    embarkedTroops: existing?.ownerId === nation.id ? existing.embarkedTroops : 0,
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
    if (!fromT || !fromStatic) return state;
    const isOwner = fromT.ownerId === order.nationId;
    const stationedHere = fromT.stationedArmies?.[order.nationId] ?? 0;
    if (!isOwner && stationedHere <= 0) return state;
    if (!fromStatic.adjacentSeaZones.includes(order.toId)) return state;
    const fleet = state.seaZones?.[order.toId];
    if (!fleet || fleet.ownerId !== order.nationId || fleet.ships <= 0) return state;

    const alreadyLandOut = state.pendingOrders
      .filter((o) => o.fromId === order.fromId && o.nationId === order.nationId)
      .reduce((acc, o) => acc + o.troops, 0);
    const alreadyEmbarkOut = existingOrders
      .filter((o) => o.kind === 'embark' && o.fromId === order.fromId && o.nationId === order.nationId)
      .reduce((acc, o) => acc + o.troops, 0);
    const alreadyEmbarkToZone = existingOrders
      .filter((o) => o.kind === 'embark' && o.nationId === order.nationId && o.toId === order.toId)
      .reduce((acc, o) => acc + o.troops, 0);

    const pool = isOwner ? Math.max(0, fromT.troops - 1) : stationedHere;
    const availTroops = Math.max(0, pool - alreadyLandOut - alreadyEmbarkOut);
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
    const fleet = state.seaZones?.[order.fromId];
    if (!fleet || fleet.ownerId !== order.nationId || fleet.ships <= 0) return state;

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

    // Single-occupant sea zone: auto-declare war when sailing into non-allied occupied waters
    const dest = state.seaZones?.[order.toId];
    if (dest && dest.ownerId !== order.nationId) {
      const destNation = next.nations[dest.ownerId];
      const isSameRealm = destNation?.overlordId === order.nationId || nation.overlordId === dest.ownerId;
      if (isSameRealm || nation.allies.includes(dest.ownerId)) {
        return state;
      }
      if (!nation.atWarWith.includes(dest.ownerId)) {
        const afterWar = declareWar(next, order.nationId, dest.ownerId);
        afterWar.pendingNavalOrders.push({
          id: `nav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nationId: order.nationId,
          kind: 'sail',
          fromId: order.fromId,
          toId: order.toId,
          ships,
          troops,
        });
        return afterWar;
      }
    }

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
    const fleet = state.seaZones?.[order.fromId];
    if (!fleet || fleet.ownerId !== order.nationId || fleet.embarkedTroops <= 0) return state;

    const alreadyOut = existingOrders
      .filter((o) => (o.kind === 'disembark' || o.kind === 'sail') && o.nationId === order.nationId && o.fromId === order.fromId)
      .reduce((acc, o) => acc + o.troops, 0);
    const availTroops = Math.max(0, fleet.embarkedTroops - alreadyOut);
    const troops = Math.min(order.troops, availTroops);
    if (troops <= 0) return state;

    const targetOwner = toT.ownerId;
    if (targetOwner !== null && targetOwner !== order.nationId) {
      const canPass = hasMilitaryAccess(state, order.nationId, targetOwner);
      if (!canPass && !nation.atWarWith.includes(targetOwner)) {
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
  troops: number,
  actingNationId?: string
): GameState {
  const fromT = state.territories[fromId];
  const toT = state.territories[toId];
  if (!fromT || !toT || troops <= 0) return state;
  if (!getAllNeighbors(fromId).includes(toId)) return state;

  const actorId = actingNationId ?? fromT.ownerId;
  if (!actorId) return state;
  const nation = state.nations[actorId];
  if (!nation) return state;

  const isOwnedSource = fromT.ownerId === actorId;
  const stationedSource = fromT.stationedArmies?.[actorId] ?? 0;
  if (!isOwnedSource && stationedSource <= 0) return state;

  // Check queued troops already leaving fromId for this actor
  const alreadyQueued = state.pendingOrders
    .filter((o) => o.fromId === fromId && o.nationId === actorId)
    .reduce((acc, o) => acc + o.troops, 0);
  const alreadyEmbark = (state.pendingNavalOrders ?? [])
    .filter((o) => o.kind === 'embark' && o.fromId === fromId && o.nationId === actorId)
    .reduce((acc, o) => acc + o.troops, 0);

  const sourcePool = isOwnedSource ? Math.max(0, fromT.troops - 1) : stationedSource;
  const available = Math.max(0, sourcePool - alreadyQueued - alreadyEmbark);
  const actualTroops = Math.min(troops, available);
  if (actualTroops <= 0) return state;

  const next = cloneState(state);
  const targetOwner = toT.ownerId;
  // Auto-declare war if attacking a claimed non-friendly nation without war state or Army Pass Pact
  if (targetOwner !== null && targetOwner !== actorId) {
    const canPass = hasMilitaryAccess(state, actorId, targetOwner);
    if (!canPass && !nation.atWarWith.includes(targetOwner)) {
      if (nation.allies.includes(targetOwner)) {
        // Must break alliance first or sign Army Pass Pact
        return state;
      }
      // Declare war automatically on invasion order
      const afterWar = declareWar(next, actorId, targetOwner);
      afterWar.pendingOrders.push({
        id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nationId: actorId,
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
    nationId: actorId,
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
    militaryAccess: [overlordId],
    relations: { [overlordId]: 80 },
    aiPersonality: 'defensive',
  };

  next.nations[newId] = newVassal;
  ensureMilitaryAccess(next, overlordId, newId);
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
  ensureMilitaryAccess(next, overlordId, targetId);
  if (!target.tradePacts.includes(overlordId)) target.tradePacts.push(overlordId);
  if (!overlord.tradePacts.includes(targetId)) overlord.tradePacts.push(targetId);

  addEvent(next, 'vassal', `${target.name} swore fealty as a vassal of ${overlord.name}!`, [overlordId, targetId]);
  return { state: next, accepted: true, reason: check.reason };
}

export function offerToBecomeVassal(
  state: GameState,
  actorId: string,
  targetId: string
): { state: GameState; accepted: boolean; reason: string } {
  const check = getBecomeVassalAcceptance(state, actorId, targetId);
  if (!check.accepted) {
    return { state, accepted: false, reason: check.reason };
  }

  const next = cloneState(state);
  const actor = next.nations[actorId];
  const overlord = next.nations[targetId];
  if (!actor || !overlord) return { state, accepted: false, reason: 'Invalid nation.' };

  actor.overlordId = targetId;
  actor.tributeRate = 0.25;
  actor.loyalty = 82;
  actor.vassalStance = 'supportive';
  actor.allies = actor.allies.filter((id) => id !== targetId);
  overlord.allies = overlord.allies.filter((id) => id !== actorId);

  // End war with new overlord if any
  actor.atWarWith = actor.atWarWith.filter((id) => id !== targetId);
  overlord.atWarWith = overlord.atWarWith.filter((id) => id !== actorId);

  // Inherit overlord's active wars
  for (const enemyId of overlord.atWarWith) {
    if (enemyId === actorId) continue;
    if (!actor.atWarWith.includes(enemyId)) actor.atWarWith.push(enemyId);
    if (next.nations[enemyId] && !next.nations[enemyId].atWarWith.includes(actorId)) {
      next.nations[enemyId].atWarWith.push(actorId);
    }
  }

  // Transfer any sub-vassals directly to the new overlord
  for (const sub of getVassalsOf(next, actorId)) {
    sub.overlordId = targetId;
    ensureMilitaryAccess(next, targetId, sub.id);
  }

  // Automatic mutual Army Pass Pact & Trade Pact
  ensureMilitaryAccess(next, actorId, targetId);
  if (!actor.tradePacts.includes(targetId)) actor.tradePacts.push(targetId);
  if (!overlord.tradePacts.includes(actorId)) overlord.tradePacts.push(actorId);

  addEvent(
    next,
    'vassal',
    `${actor.name} pledged fealty and became a vassal of ${overlord.name} (Army Pass Pact automatically established).`,
    [actorId, targetId]
  );
  return { state: next, accepted: true, reason: check.reason };
}

export function proposeMilitaryAccess(
  state: GameState,
  actorId: string,
  targetId: string
): { state: GameState; accepted: boolean; reason: string } {
  const check = getMilitaryAccessAcceptance(state, actorId, targetId);
  if (!check.accepted) {
    return { state, accepted: false, reason: check.reason };
  }
  const next = cloneState(state);
  ensureMilitaryAccess(next, actorId, targetId);
  const aName = next.nations[actorId]?.name ?? actorId;
  const bName = next.nations[targetId]?.name ?? targetId;
  addEvent(next, 'alliance', `${aName} and ${bName} signed a mutual Army Pass Pact.`, [actorId, targetId]);
  return { state: next, accepted: true, reason: check.reason };
}

export function revokeMilitaryAccess(
  state: GameState,
  actorId: string,
  targetId: string
): GameState {
  const a = state.nations[actorId];
  const b = state.nations[targetId];
  if (!a || !b) return state;
  // Blocked between vassal and overlord
  if (a.overlordId === targetId || b.overlordId === actorId) return state;

  const next = cloneState(state);
  next.nations[actorId].militaryAccess = (next.nations[actorId].militaryAccess ?? []).filter((id) => id !== targetId);
  next.nations[targetId].militaryAccess = (next.nations[targetId].militaryAccess ?? []).filter((id) => id !== actorId);
  repatriateStationedArmies(next, actorId, targetId);
  repatriateStationedArmies(next, targetId, actorId);
  addEvent(
    next,
    'system',
    `${a.name} revoked its Army Pass Pact with ${b.name}; passing armies returned home.`,
    [actorId, targetId]
  );
  return next;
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

export function declareWar(
  state: GameState,
  attackerId: string,
  targetId: string,
  skipAllyReactions = false
): GameState {
  if (attackerId === targetId) return state;
  const attacker = state.nations[attackerId];
  const target = state.nations[targetId];
  if (!attacker || !target || attacker.isEliminated || target.isEliminated) return state;
  if (attacker.atWarWith.includes(targetId)) return state;

  let next = cloneState(state);
  const a = next.nations[attackerId];
  const b = next.nations[targetId];

  // Sever vassalage if declaring war on own vassal or overlord
  if (b.overlordId === attackerId) {
    b.overlordId = null;
    b.syncColorWithOverlord = false;
  }
  if (a.overlordId === targetId) {
    a.overlordId = null;
    a.syncColorWithOverlord = false;
  }

  // Clear any active truce between both nations
  delete a.truces[targetId];
  delete b.truces[attackerId];

  a.allies = a.allies.filter((id) => id !== targetId);
  b.allies = b.allies.filter((id) => id !== attackerId);
  a.tradePacts = a.tradePacts.filter((id) => id !== targetId);
  b.tradePacts = b.tradePacts.filter((id) => id !== attackerId);
  a.militaryAccess = (a.militaryAccess ?? []).filter((id) => id !== targetId);
  b.militaryAccess = (b.militaryAccess ?? []).filter((id) => id !== attackerId);
  repatriateStationedArmies(next, attackerId, targetId);
  repatriateStationedArmies(next, targetId, attackerId);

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

  // Reactive AI Ally Diplomacy: allies of target revoke Army Pass Pacts, drop trade & honor alliance
  if (!skipAllyReactions) {
    const targetAllies = [...next.nations[targetId].allies];
    for (const allyId of targetAllies) {
      const ally = next.nations[allyId];
      if (!ally || ally.isEliminated || ally.isPlayer || allyId === attackerId) continue;
      if (ally.atWarWith.includes(attackerId)) continue;

      ally.relations[attackerId] = Math.max(-100, (ally.relations[attackerId] ?? 0) - 45);
      next.nations[attackerId].relations[allyId] = Math.max(
        -100,
        (next.nations[attackerId].relations[allyId] ?? 0) - 45
      );

      // Revoke Army Pass Pact with aggressor immediately
      const hadAccess =
        (ally.militaryAccess ?? []).includes(attackerId) ||
        (next.nations[attackerId].militaryAccess ?? []).includes(allyId);
      if (hadAccess && ally.overlordId !== attackerId && next.nations[attackerId].overlordId !== allyId) {
        ally.militaryAccess = (ally.militaryAccess ?? []).filter((id) => id !== attackerId);
        next.nations[attackerId].militaryAccess = (next.nations[attackerId].militaryAccess ?? []).filter(
          (id) => id !== allyId
        );
        repatriateStationedArmies(next, attackerId, allyId);
        repatriateStationedArmies(next, allyId, attackerId);
        addEvent(
          next,
          'system',
          `${ally.name} revoked its Army Pass Pact with ${next.nations[attackerId].name} after the attack on ${next.nations[targetId].name}!`,
          [allyId, attackerId, targetId]
        );
      }

      // Sever trade pacts with aggressor
      ally.tradePacts = ally.tradePacts.filter((id) => id !== attackerId);
      next.nations[attackerId].tradePacts = next.nations[attackerId].tradePacts.filter((id) => id !== allyId);

      // Honor defensive alliance if not torn between both allies
      if (!ally.allies.includes(attackerId) && (ally.relations[targetId] ?? 0) >= 15) {
        const allyName = ally.name;
        const tName = next.nations[targetId].name;
        const aName = next.nations[attackerId].name;
        next = declareWar(next, allyId, attackerId, true);
        addEvent(
          next,
          'war',
          `${allyName} honored its alliance with ${tName} and declared war on ${aName}!`,
          [allyId, attackerId, targetId]
        );
      }
    }
  }

  return next;
}

function transferProvincePeacefully(state: GameState, territoryId: string, newOwnerId: string): void {
  const t = state.territories[territoryId];
  if (!t || !t.ownerId || t.ownerId === newOwnerId) return;
  const oldOwnerId = t.ownerId;
  const oldOwner = state.nations[oldOwnerId];

  // Evacuate old owner's garrison back to their homeland
  const evacuatedTroops = Math.max(0, t.troops);
  if (evacuatedTroops > 0 && oldOwner) {
    const dest =
      oldOwner.capitalId && oldOwner.capitalId !== territoryId && state.territories[oldOwner.capitalId]?.ownerId === oldOwnerId
        ? state.territories[oldOwner.capitalId]
        : Object.values(state.territories).find((x) => x.id !== territoryId && x.ownerId === oldOwnerId);
    if (dest) dest.troops += evacuatedTroops;
    else oldOwner.manpower += evacuatedTroops;
  }

  evacuateCapturedAircraft(state, territoryId, oldOwnerId, 0);
  state.pendingOrders = state.pendingOrders.filter((o) => o.fromId !== territoryId && o.toId !== territoryId);
  state.pendingAirOrders = (state.pendingAirOrders ?? []).filter((o) => o.fromId !== territoryId && o.toId !== territoryId);

  t.ownerId = newOwnerId;
  t.troops = 5;
}

export function executeRegionExchange(
  state: GameState,
  proposerId: string,
  targetId: string,
  proposal: RegionExchangeProposal
): GameState {
  const next = cloneState(state);
  const p = next.nations[proposerId];
  const t = next.nations[targetId];
  if (!p || !t) return state;

  const giveGold = Math.max(0, Math.round(proposal.giveGold));
  const recvGold = Math.max(0, Math.round(proposal.receiveGold));
  p.treasury = Math.max(0, p.treasury - giveGold + recvGold);
  t.treasury = Math.max(0, t.treasury - recvGold + giveGold);

  const givenNames: string[] = [];
  const recvNames: string[] = [];
  for (const tid of proposal.giveTerritoryIds) {
    if (next.territories[tid]?.ownerId === proposerId && tid !== p.capitalId) {
      transferProvincePeacefully(next, tid, targetId);
      givenNames.push(WORLD_MAP.byId[tid]?.name ?? tid);
    }
  }
  for (const tid of proposal.receiveTerritoryIds) {
    if (next.territories[tid]?.ownerId === targetId && tid !== t.capitalId) {
      transferProvincePeacefully(next, tid, proposerId);
      recvNames.push(WORLD_MAP.byId[tid]?.name ?? tid);
    }
  }

  p.relations[targetId] = Math.min(100, (p.relations[targetId] ?? 0) + 10);
  t.relations[proposerId] = Math.min(100, (t.relations[proposerId] ?? 0) + 10);

  const gStr = givenNames.length > 0 ? givenNames.slice(0, 3).join(', ') : giveGold > 0 ? `${giveGold}g` : 'nothing';
  const rStr = recvNames.length > 0 ? recvNames.slice(0, 3).join(', ') : recvGold > 0 ? `${recvGold}g` : 'nothing';
  addEvent(
    next,
    'alliance',
    `Region Exchange: ${p.name} traded (${gStr}) with ${t.name} for (${rStr}).`,
    [proposerId, targetId],
    proposal.receiveTerritoryIds[0] ?? proposal.giveTerritoryIds[0]
  );
  return next;
}

export function proposeRegionExchange(
  state: GameState,
  proposerId: string,
  targetId: string,
  proposal: RegionExchangeProposal
): { state: GameState; accepted: boolean; reason: string } {
  const check = getRegionExchangeAcceptance(state, proposerId, targetId, proposal);
  if (!check.accepted) {
    return { state, accepted: false, reason: check.reason };
  }
  return {
    state: executeRegionExchange(state, proposerId, targetId, proposal),
    accepted: true,
    reason: check.reason,
  };
}

export function respondToDiplomaticOffer(
  state: GameState,
  offerId: string,
  accept: boolean
): { state: GameState; message: string } {
  const offer = (state.incomingOffers ?? []).find((o) => o.id === offerId);
  if (!offer) return { state, message: 'Offer no longer available.' };

  let next = cloneState(state);
  next.incomingOffers = (next.incomingOffers ?? []).filter((o) => o.id !== offerId);
  const sender = next.nations[offer.fromId];
  const receiver = next.nations[offer.toId];
  if (!sender || !receiver || sender.isEliminated) {
    return { state: next, message: 'Sender nation is no longer active.' };
  }

  if (!accept) {
    sender.relations[receiver.id] = Math.max(-100, (sender.relations[receiver.id] ?? 0) - 6);
    addEvent(next, 'system', `${receiver.name} declined ${sender.name}'s ${offer.kind.replace('_', ' ')} proposal.`, [sender.id, receiver.id]);
    return { state: next, message: `Declined proposal from ${sender.name}.` };
  }

  if (offer.kind === 'alliance') {
    if (!sender.atWarWith.includes(receiver.id)) {
      if (!sender.allies.includes(receiver.id)) sender.allies.push(receiver.id);
      if (!receiver.allies.includes(sender.id)) receiver.allies.push(sender.id);
      sender.relations[receiver.id] = Math.min(100, (sender.relations[receiver.id] ?? 0) + 25);
      receiver.relations[sender.id] = Math.min(100, (receiver.relations[sender.id] ?? 0) + 25);
      addEvent(next, 'alliance', `${receiver.name} accepted ${sender.name}'s offer and forged a Grand Alliance!`, [sender.id, receiver.id]);
      return { state: next, message: `Grand Alliance formed with ${sender.name}!` };
    }
  } else if (offer.kind === 'military_access') {
    if (!sender.atWarWith.includes(receiver.id)) {
      ensureMilitaryAccess(next, sender.id, receiver.id);
      addEvent(next, 'alliance', `${receiver.name} accepted ${sender.name}'s mutual Army Pass Pact!`, [sender.id, receiver.id]);
      return { state: next, message: `Army Pass Pact active with ${sender.name}!` };
    }
  } else if (offer.kind === 'trade_pact') {
    if (!sender.atWarWith.includes(receiver.id)) {
      if (!sender.tradePacts.includes(receiver.id)) sender.tradePacts.push(receiver.id);
      if (!receiver.tradePacts.includes(sender.id)) receiver.tradePacts.push(sender.id);
      sender.relations[receiver.id] = Math.min(100, (sender.relations[receiver.id] ?? 0) + 12);
      receiver.relations[sender.id] = Math.min(100, (receiver.relations[sender.id] ?? 0) + 12);
      addEvent(next, 'economy', `${receiver.name} signed a Trade Pact with ${sender.name}.`, [sender.id, receiver.id]);
      return { state: next, message: `Trade Pact signed with ${sender.name}!` };
    }
  } else if (offer.kind === 'peace') {
    sender.atWarWith = sender.atWarWith.filter((id) => id !== receiver.id);
    receiver.atWarWith = receiver.atWarWith.filter((id) => id !== sender.id);
    sender.truces[receiver.id] = next.turn + 5;
    receiver.truces[sender.id] = next.turn + 5;
    next.pendingOrders = next.pendingOrders.filter(
      (o) =>
        !(o.nationId === sender.id && next.territories[o.toId]?.ownerId === receiver.id) &&
        !(o.nationId === receiver.id && next.territories[o.toId]?.ownerId === sender.id)
    );
    for (const v of getVassalsOf(next, receiver.id)) {
      v.atWarWith = v.atWarWith.filter((id) => id !== sender.id);
      sender.atWarWith = sender.atWarWith.filter((id) => id !== v.id);
    }
    addEvent(next, 'peace', `${receiver.name} accepted ${sender.name}'s White Peace proposal.`, [sender.id, receiver.id]);
    return { state: next, message: `Peace signed with ${sender.name}!` };
  } else if (offer.kind === 'region_exchange' && offer.exchange) {
    const valid =
      !sender.atWarWith.includes(receiver.id) &&
      offer.exchange.giveGold <= sender.treasury &&
      offer.exchange.receiveGold <= receiver.treasury &&
      offer.exchange.giveTerritoryIds.every((id) => next.territories[id]?.ownerId === sender.id && id !== sender.capitalId) &&
      offer.exchange.receiveTerritoryIds.every((id) => next.territories[id]?.ownerId === receiver.id && id !== receiver.capitalId);
    if (!valid) {
      return { state: next, message: 'Region exchange terms are no longer valid.' };
    }
    next = executeRegionExchange(next, sender.id, receiver.id, offer.exchange);
    return { state: next, message: `Completed region exchange with ${sender.name}!` };
  }

  return { state: next, message: `Proposal from ${sender.name} expired.` };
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
    ensureMilitaryAccess(next, proposerId, targetId);
    // Transfer any vassals target held
    for (const tv of getVassalsOf(next, targetId)) {
      tv.overlordId = proposerId;
      tv.loyalty = 65;
      ensureMilitaryAccess(next, proposerId, tv.id);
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

function computeAttackPower(
  nation: Nation,
  troops: number,
  isSea: boolean,
  fromTerritoryId: string,
  supplied = true,
  armorCount = 0,
  marineCount = 0,
  targetTerritoryId?: string
): number {
  const gov = GOVERNMENTS[nation.government];
  const terrain = WORLD_MAP.byId[fromTerritoryId]?.terrain ?? 'plains';
  const targetTerrain = targetTerritoryId ? WORLD_MAP.byId[targetTerritoryId]?.terrain ?? 'plains' : terrain;
  const terrainAtk = TERRAIN_DEFS[terrain]?.attackMod ?? 0;
  const branches = getTechBranches(nation);
  let mult = 1 + gov.attackMod + terrainAtk + (nation.techLevel - 1) * 0.08 + (branches.land - 1) * 0.08;
  if (nation.traits.includes('iron_discipline')) mult += 0.12;
  if (armorCount > 0) {
    const ratio = Math.min(1, armorCount / Math.max(1, troops));
    const armorFactor = targetTerrain === 'plains' || targetTerrain === 'desert' ? 1.8 : 0.9;
    mult += Math.min(0.45, ratio * armorFactor);
  }
  if (isSea) {
    const marineRatio = Math.min(1, marineCount / Math.max(1, troops));
    if (marineRatio > 0) {
      mult += marineRatio * 0.25;
    } else if (!nation.traits.includes('maritime_hegemony')) {
      mult -= 0.1;
    }
  }
  if (!supplied) mult *= 0.75;
  return troops * Math.max(0.4, mult);
}

function computeDefensePower(
  nation: Nation,
  troops: number,
  fortLevel: number,
  isCapital: boolean,
  territoryId: string,
  supplied = true
): number {
  const gov = GOVERNMENTS[nation.government];
  const terrain = WORLD_MAP.byId[territoryId]?.terrain ?? 'plains';
  const terrainDef = TERRAIN_DEFS[terrain]?.defenseMod ?? 0;
  const branches = getTechBranches(nation);
  let mult = 1 + gov.defenseMod + terrainDef + (nation.techLevel - 1) * 0.08 + (branches.land - 1) * 0.08 + fortLevel * 0.22;
  if (isCapital) mult += 0.15;
  if (nation.traits.includes('fortress_mentality')) mult += 0.18;
  if (!supplied) mult *= 0.7;
  return troops * Math.max(0.45, mult);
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
  const branches = getTechBranches(nation);
  let mult = 1 + (nation.techLevel - 1) * 0.08 + (branches.naval - 1) * 0.12;
  if (nation.traits.includes('maritime_hegemony')) mult += 0.25;
  if (nation.traits.includes('iron_discipline')) mult += 0.08;
  return ships * mult;
}

function computeAirPower(nation: Nation, squadrons: number): number {
  const branches = getTechBranches(nation);
  let mult = 1 + (nation.techLevel - 1) * 0.08 + (branches.air - 1) * 0.14;
  if (nation.traits.includes('industrial_engine')) mult += 0.15;
  return squadrons * mult;
}

export function resolveTurn(state: GameState): GameState {
  let next = cloneState(state);
  next.lastTurnBattles = [];
  next.lastTurnNavalBattles = [];
  next.lastTurnAirBattles = [];
  next.lastTurnNukes = [];
  // Prune stale incoming diplomatic offers older than 4 turns
  next.incomingOffers = (next.incomingOffers ?? []).filter(
    (off) => next.turn - off.turn <= 4 && next.nations[off.fromId] && !next.nations[off.fromId].isEliminated
  );

  // 0. Rally Point Auto-March (moves rear garrisons toward player/nation rally point)
  for (const nation of Object.values(next.nations)) {
    if (nation.isEliminated || !nation.rallyPointId) continue;
    const rallyId = nation.rallyPointId;
    if (next.territories[rallyId]?.ownerId !== nation.id) {
      nation.rallyPointId = null;
      continue;
    }
    const hops = getTechBranches(nation).industry >= 2 ? 2 : 1;
    const autoIds = Object.values(next.territories)
      .filter((t) => t.ownerId === nation.id && t.id !== rallyId && t.autoMarchToRally && t.troops > 2)
      .map((t) => t.id);

    for (const srcId of autoIds) {
      let curId = srcId;
      for (let h = 0; h < hops; h++) {
        if (curId === rallyId) break;
        const curT = next.territories[curId];
        if (!curT || curT.ownerId !== nation.id || curT.troops <= 2) break;
        const stepId = findNextStepToward(next, nation.id, curId, rallyId);
        if (!stepId) break;
        const moveTroops = curT.troops - 2;
        const ratio = moveTroops / Math.max(1, curT.troops);
        const moveArmor = Math.min(curT.armor ?? 0, Math.round((curT.armor ?? 0) * ratio));
        const moveMarines = Math.min(curT.marines ?? 0, Math.round((curT.marines ?? 0) * ratio));
        curT.troops -= moveTroops;
        curT.armor = Math.max(0, (curT.armor ?? 0) - moveArmor);
        curT.marines = Math.max(0, (curT.marines ?? 0) - moveMarines);

        const stepT = next.territories[stepId];
        if (stepT.ownerId === nation.id) {
          stepT.troops += moveTroops;
          stepT.armor = (stepT.armor ?? 0) + moveArmor;
          stepT.marines = (stepT.marines ?? 0) + moveMarines;
          curId = stepId;
        } else {
          if (!stepT.stationedArmies) stepT.stationedArmies = {};
          stepT.stationedArmies[nation.id] = (stepT.stationedArmies[nation.id] ?? 0) + moveTroops;
          break;
        }
      }
    }
  }

  // 1. AI decisions
  const ai = computeAiDecisions(next);

  for (const sup of ai.suppressUnrest) {
    next = suppressRebels(next, sup.territoryId);
  }
  for (const bu of ai.branchUpgrades) {
    next = upgradeTechBranch(next, bu.nationId, bu.branch);
  }

  for (const sb of ai.shipBuilds) {
    const n = next.nations[next.territories[sb.territoryId]?.ownerId ?? ''];
    const occ = next.seaZones[sb.seaZoneId];
    if (occ && n && occ.ownerId !== n.id) continue; // blockaded
    if (n && n.treasury >= sb.costGold && n.manpower >= sb.costManpower) {
      n.treasury -= sb.costGold;
      n.manpower -= sb.costManpower;
      const cur = next.seaZones[sb.seaZoneId];
      next.seaZones[sb.seaZoneId] = {
        ownerId: n.id,
        ships: (cur?.ownerId === n.id ? cur.ships : 0) + sb.count,
        embarkedTroops: cur?.ownerId === n.id ? cur.embarkedTroops : 0,
      };
    }
  }

  for (const ab of ai.airbaseBuilds) {
    const t = next.territories[ab.territoryId];
    const n = t && t.ownerId ? next.nations[t.ownerId] : null;
    if (n && t && (t.airbaseLevel ?? 0) < 3 && n.treasury >= ab.cost) {
      n.treasury -= ab.cost;
      t.airbaseLevel = (t.airbaseLevel ?? 0) + 1;
    }
  }

  for (const ac of ai.aircraftBuilds) {
    const t = next.territories[ac.territoryId];
    const n = t && t.ownerId ? next.nations[t.ownerId] : null;
    if (n && t && (t.airbaseLevel ?? 0) > 0 && n.treasury >= ac.costGold && n.manpower >= ac.costManpower) {
      const cap = getAirbaseCapacity(t);
      const room = Math.max(0, cap - (t.aircraft ?? 0));
      const addCount = Math.min(ac.count, room);
      if (addCount > 0) {
        n.treasury -= ac.costGold;
        n.manpower -= ac.costManpower;
        t.aircraft = (t.aircraft ?? 0) + addCount;
      }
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

  for (const rev of ai.revokeAccess) {
    next = revokeMilitaryAccess(next, rev.actorId, rev.targetId);
  }

  for (const w of ai.declareWars) {
    next = declareWar(next, w.attackerId, w.targetId);
  }

  for (const p of ai.makePeaces) {
    const res = proposePeace(next, p.nationA, p.nationB, 'white_peace');
    if (res.accepted) next = res.state;
  }

  // AI diplomatic proposals (AI <-> AI resolved directly, AI -> Player delivered to Diplomatic Inbox)
  for (const prop of ai.diplomaticProposals) {
    const sender = next.nations[prop.fromId];
    const target = next.nations[prop.toId];
    if (!sender || !target || sender.isEliminated || target.isEliminated) continue;

    if (prop.toId === next.playerNationId) {
      if (!next.incomingOffers) next.incomingOffers = [];
      const dup = next.incomingOffers.some((o) => o.fromId === prop.fromId && o.kind === prop.kind);
      if (!dup && next.incomingOffers.length < 5) {
        next.incomingOffers.push({
          id: `off-${next.turn}-${prop.fromId}-${prop.kind}-${Math.random().toString(36).slice(2, 6)}`,
          fromId: prop.fromId,
          toId: prop.toId,
          kind: prop.kind,
          turn: next.turn,
          summary: prop.summary,
          exchange: prop.exchange,
        });
        addEvent(
          next,
          'alliance',
          `Diplomatic Dispatch: ${sender.name} sent a ${prop.kind.replace('_', ' ')} proposal (open Inbox).`,
          [prop.fromId, prop.toId]
        );
      }
      continue;
    }

    if (prop.kind === 'alliance') {
      const res = formAlliance(next, prop.fromId, prop.toId);
      if (res.accepted) next = res.state;
    } else if (prop.kind === 'military_access') {
      const res = proposeMilitaryAccess(next, prop.fromId, prop.toId);
      if (res.accepted) next = res.state;
    } else if (prop.kind === 'trade_pact') {
      next = signTradePact(next, prop.fromId, prop.toId);
    } else if (prop.kind === 'region_exchange' && prop.exchange) {
      const res = proposeRegionExchange(next, prop.fromId, prop.toId, prop.exchange);
      if (res.accepted) next = res.state;
    }
  }

  // Compute Supply Map once before combat resolution
  const preSupply = computeSupplyMap(next);

  // 2-air. Resolve Aviation & Air Missions BEFORE ground combat so CAS boosts ground battles
  const allAirOrders: PendingAirOrder[] = [...(next.pendingAirOrders ?? []), ...ai.airOrders];
  next.pendingAirOrders = [];

  // (i) Rebase squadrons
  for (const ord of allAirOrders) {
    if (ord.kind !== 'rebase') continue;
    const fromT = next.territories[ord.fromId];
    const toT = next.territories[ord.toId];
    const n = next.nations[ord.nationId];
    if (!fromT || !toT || !n || fromT.ownerId !== ord.nationId || (toT.airbaseLevel ?? 0) <= 0) continue;
    if (!isInAirRange(ord.fromId, ord.toId, n)) continue;
    const room = Math.max(0, getAirbaseCapacity(toT) - (toT.aircraft ?? 0));
    const move = Math.min(ord.aircraft, fromT.aircraft ?? 0, room);
    if (move <= 0) continue;
    fromT.aircraft = (fromT.aircraft ?? 0) - move;
    toT.aircraft = (toT.aircraft ?? 0) + move;
  }

  // Track deployed air superiority missions per target province
  const activeAirSup = new Map<string, { nationId: string; fromId: string; count: number }[]>();
  const returnAirPool: { fromId: string; nationId: string; count: number }[] = [];

  const withdrawMissionAircraft = (ord: PendingAirOrder): number => {
    const fromT = next.territories[ord.fromId];
    if (!fromT || fromT.ownerId !== ord.nationId) return 0;
    const send = Math.min(ord.aircraft, fromT.aircraft ?? 0);
    if (send > 0) fromT.aircraft = (fromT.aircraft ?? 0) - send;
    return send;
  };

  for (const ord of allAirOrders) {
    if (ord.kind !== 'air_superiority') continue;
    const n = next.nations[ord.nationId];
    if (!n || !isInAirRange(ord.fromId, ord.toId, n)) continue;
    const send = withdrawMissionAircraft(ord);
    if (send <= 0) continue;
    let list = activeAirSup.get(ord.toId);
    if (!list) {
      list = [];
      activeAirSup.set(ord.toId, list);
    }
    list.push({ nationId: ord.nationId, fromId: ord.fromId, count: send });
  }

  // (ii) Dogfights in provinces with competing air superiority wings
  const airSupController = new Map<string, { nationId: string; count: number }>();
  for (const [toId, wings] of activeAirSup.entries()) {
    const byNation = new Map<string, { count: number; sources: { fromId: string; count: number }[] }>();
    for (const w of wings) {
      const g = byNation.get(w.nationId) ?? { count: 0, sources: [] };
      g.count += w.count;
      g.sources.push({ fromId: w.fromId, count: w.count });
      byNation.set(w.nationId, g);
    }
    const nationsHere = Array.from(byNation.entries());
    if (nationsHere.length === 1) {
      const [nid, grp] = nationsHere[0];
      airSupController.set(toId, { nationId: nid, count: grp.count });
      for (const s of grp.sources) returnAirPool.push({ fromId: s.fromId, nationId: nid, count: s.count });
      continue;
    }

    // Fight dogfight between strongest pair of opposing nations
    nationsHere.sort((a, b) => b[1].count - a[1].count);
    const [idA, grpA] = nationsHere[0];
    const [idB, grpB] = nationsHere[1];
    const nA = next.nations[idA];
    const nB = next.nations[idB];
    if (nA && nB && nA.atWarWith.includes(idB)) {
      const pA = computeAirPower(nA, grpA.count);
      const pB = computeAirPower(nB, grpB.count);
      const aWon = pA >= pB;
      const ratio = Math.min(pA, pB) / Math.max(1, Math.max(pA, pB));
      const aSurv = aWon ? Math.max(1, Math.round(grpA.count * (1 - ratio * 0.55))) : Math.max(0, Math.round(grpA.count * 0.35));
      const bSurv = !aWon ? Math.max(1, Math.round(grpB.count * (1 - ratio * 0.55))) : Math.max(0, Math.round(grpB.count * 0.35));

      airSupController.set(toId, { nationId: aWon ? idA : idB, count: aWon ? aSurv : bSurv });
      adjustWarScore(next, aWon ? idA : idB, aWon ? idB : idA, 4);
      if (grpA.sources[0]) returnAirPool.push({ fromId: grpA.sources[0].fromId, nationId: idA, count: aSurv });
      if (grpB.sources[0]) returnAirPool.push({ fromId: grpB.sources[0].fromId, nationId: idB, count: bSurv });

      next.lastTurnAirBattles?.push({
        id: `dog-${toId}-${idA}-${idB}`,
        fromId: grpA.sources[0]?.fromId ?? toId,
        toId,
        kind: 'dogfight',
        attackerId: idA,
        defenderId: idB,
        won: aWon,
        color: aWon ? nA.color : nB.color,
      });

      if (nA.isPlayer || nB.isPlayer) {
        const winN = aWon ? nA : nB;
        const loseN = aWon ? nB : nA;
        addEvent(
          next,
          'war',
          `Air Battle over ${WORLD_MAP.byId[toId]?.name ?? toId}: ${winN.name} defeated ${loseN.name}'s interceptors!`,
          [idA, idB],
          toId
        );
      }
    } else {
      for (const [nid, grp] of nationsHere) {
        for (const s of grp.sources) returnAirPool.push({ fromId: s.fromId, nationId: nid, count: s.count });
      }
    }
  }

  // (iii) CAS & (iv) Strategic Bombing
  const casBonusMap = new Map<string, number>(); // "nationId::toId" -> bonus fraction (up to +0.4)
  for (const ord of allAirOrders) {
    if (ord.kind !== 'cas' && ord.kind !== 'strat_bomb') continue;
    const attacker = next.nations[ord.nationId];
    const toT = next.territories[ord.toId];
    if (!attacker || !toT || !toT.ownerId || !isInAirRange(ord.fromId, ord.toId, attacker)) continue;
    if (toT.ownerId !== ord.nationId && !attacker.atWarWith.includes(toT.ownerId)) continue;

    let surviving = withdrawMissionAircraft(ord);
    if (surviving <= 0) continue;

    // Interception check against enemy air superiority over toId
    const sup = airSupController.get(ord.toId);
    if (sup && sup.nationId !== ord.nationId && attacker.atWarWith.includes(sup.nationId)) {
      const loss = Math.min(surviving - 1, Math.max(1, Math.ceil(sup.count * 0.35)));
      surviving = Math.max(0, surviving - Math.max(0, loss));
      next.lastTurnAirBattles?.push({
        id: `int-${ord.fromId}-${ord.toId}-${sup.nationId}`,
        fromId: ord.fromId,
        toId: ord.toId,
        kind: 'dogfight',
        attackerId: sup.nationId,
        defenderId: ord.nationId,
        won: surviving <= 0,
        color: next.nations[sup.nationId]?.color ?? '#38bdf8',
      });
    }

    if (surviving <= 0) continue;
    const defender = next.nations[toT.ownerId];
    const tName = WORLD_MAP.byId[ord.toId]?.name ?? ord.toId;

    if (ord.kind === 'cas') {
      const key = `${ord.nationId}::${ord.toId}`;
      casBonusMap.set(key, Math.min(0.4, (casBonusMap.get(key) ?? 0) + surviving * 0.08));

      if (toT.ownerId !== ord.nationId) {
        const strikeKills = Math.min(Math.max(0, toT.troops - 1), Math.round(surviving * 1.4));
        if (strikeKills > 0) toT.troops -= strikeKills;
        if (attacker.isPlayer || defender?.isPlayer) {
          addEvent(
            next,
            'war',
            `Air Strike (CAS) on ${tName}: ${attacker.name} (${surviving} sq) inflicted ${strikeKills} casualties.`,
            [ord.nationId, toT.ownerId],
            ord.toId
          );
        }
      }
      next.lastTurnAirBattles?.push({
        id: `cas-${ord.fromId}-${ord.toId}-${ord.nationId}`,
        fromId: ord.fromId,
        toId: ord.toId,
        kind: 'cas',
        attackerId: ord.nationId,
        defenderId: toT.ownerId,
        won: true,
        color: attacker.color,
      });
    } else if (ord.kind === 'strat_bomb' && toT.ownerId !== ord.nationId) {
      let destroyedText = 'infrastructure';
      if (toT.fortLevel > 0) {
        toT.fortLevel = Math.max(0, toT.fortLevel - 1);
        destroyedText = 'fortifications';
      } else if ((toT.airbaseLevel ?? 0) > 0 && surviving >= 2) {
        toT.airbaseLevel = Math.max(0, (toT.airbaseLevel ?? 0) - 1);
        destroyedText = 'airbase';
      } else if (toT.barracks > 0) {
        toT.barracks = Math.max(0, toT.barracks - 1);
        destroyedText = 'barracks';
      } else if (toT.economy > 1) {
        toT.economy = Math.max(1, toT.economy - 1);
        destroyedText = 'economy';
      }
      const parkedLoss = Math.min(toT.aircraft ?? 0, Math.ceil(surviving * 0.5));
      if (parkedLoss > 0) toT.aircraft = (toT.aircraft ?? 0) - parkedLoss;

      if (attacker.isPlayer || defender?.isPlayer) {
        addEvent(
          next,
          'war',
          `Strategic Bombing of ${tName}: ${attacker.name} damaged ${destroyedText}${parkedLoss > 0 ? ` and destroyed ${parkedLoss} parked squadrons` : ''}!`,
          [ord.nationId, toT.ownerId],
          ord.toId
        );
      }
      next.lastTurnAirBattles?.push({
        id: `bomb-${ord.fromId}-${ord.toId}-${ord.nationId}`,
        fromId: ord.fromId,
        toId: ord.toId,
        kind: 'strat_bomb',
        attackerId: ord.nationId,
        defenderId: toT.ownerId,
        won: true,
        color: attacker.color,
      });
    }

    returnAirPool.push({ fromId: ord.fromId, nationId: ord.nationId, count: surviving });
  }

  // Return surviving mission squadrons to base airfields
  for (const ret of returnAirPool) {
    if (ret.count <= 0) continue;
    const base = next.territories[ret.fromId];
    if (base && base.ownerId === ret.nationId && (base.airbaseLevel ?? 0) > 0) {
      base.aircraft = Math.min(getAirbaseCapacity(base), (base.aircraft ?? 0) + ret.count);
    } else {
      const alt = Object.values(next.territories).find(
        (x) => x.ownerId === ret.nationId && (x.airbaseLevel ?? 0) > 0 && (x.aircraft ?? 0) < getAirbaseCapacity(x)
      );
      if (alt) alt.aircraft = Math.min(getAirbaseCapacity(alt), (alt.aircraft ?? 0) + ret.count);
    }
  }

  const allOrders: PendingOrder[] = [...next.pendingOrders, ...ai.orders];
  next.pendingOrders = [];

  // 2a. Execute friendly & Army Pass Pact transfers first, collect unclaimed expeditions, and group hostile assaults
  const deductSourceTroops = (fromT: GameState['territories'][string], nationId: string, requested: number): number => {
    if (fromT.ownerId === nationId) {
      const sendCount = Math.min(requested, Math.max(0, fromT.troops - 1));
      if (sendCount > 0) fromT.troops -= sendCount;
      return sendCount;
    }
    const stationed = fromT.stationedArmies?.[nationId] ?? 0;
    const sendCount = Math.min(requested, stationed);
    if (sendCount > 0 && fromT.stationedArmies) {
      const rem = stationed - sendCount;
      if (rem <= 0) delete fromT.stationedArmies[nationId];
      else fromT.stationedArmies[nationId] = rem;
      if (Object.keys(fromT.stationedArmies).length === 0) fromT.stationedArmies = undefined;
    }
    return sendCount;
  };

  const unclaimedGroups = new Map<string, Map<string, PendingOrder[]>>();
  const assaultGroups = new Map<string, PendingOrder[]>();

  for (const ord of allOrders) {
    const fromT = next.territories[ord.fromId];
    const toT = next.territories[ord.toId];
    if (!fromT || !toT) continue;
    const ownsSource = fromT.ownerId === ord.nationId;
    const hasStationed = (fromT.stationedArmies?.[ord.nationId] ?? 0) > 0;
    if (!ownsSource && !hasStationed) continue;

    if (toT.ownerId === ord.nationId) {
      const sendCount = deductSourceTroops(fromT, ord.nationId, ord.troops);
      if (sendCount <= 0) continue;
      toT.troops += sendCount;
      continue;
    }

    if (toT.ownerId !== null && hasMilitaryAccess(next, ord.nationId, toT.ownerId)) {
      const sendCount = deductSourceTroops(fromT, ord.nationId, ord.troops);
      if (sendCount <= 0) continue;
      if (!toT.stationedArmies) toT.stationedArmies = {};
      toT.stationedArmies[ord.nationId] = (toT.stationedArmies[ord.nationId] ?? 0) + sendCount;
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
        if (!fromT) continue;
        const sendCount = deductSourceTroops(fromT, nid, ord.troops);
        if (sendCount <= 0) continue;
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
    let totalArmorSent = 0;
    let totalMarinesSent = 0;
    let totalAtkPower = 0;
    const contributors: { fromId: string; sent: number }[] = [];

    for (const ord of grp) {
      const fromT = next.territories[ord.fromId];
      if (!fromT) continue;
      const beforeTroops = Math.max(1, fromT.troops);
      const sendCount = deductSourceTroops(fromT, attackerId, ord.troops);
      if (sendCount <= 0) continue;
      const frac = Math.min(1, sendCount / beforeTroops);
      const sentArmor = fromT.ownerId === attackerId ? Math.min(fromT.armor ?? 0, Math.round((fromT.armor ?? 0) * frac)) : 0;
      const sentMarines = fromT.ownerId === attackerId ? Math.min(fromT.marines ?? 0, Math.round((fromT.marines ?? 0) * frac)) : 0;
      if (sentArmor > 0) fromT.armor = Math.max(0, (fromT.armor ?? 0) - sentArmor);
      if (sentMarines > 0) fromT.marines = Math.max(0, (fromT.marines ?? 0) - sentMarines);
      totalTroopsSent += sendCount;
      totalArmorSent += sentArmor;
      totalMarinesSent += sentMarines;
      const atkSupplied = preSupply[ord.fromId] ?? true;
      totalAtkPower += computeAttackPower(
        attacker,
        sendCount,
        ord.isSeaCrossing,
        ord.fromId,
        atkSupplied,
        sentArmor,
        sentMarines,
        toId
      );
      contributors.push({ fromId: ord.fromId, sent: sendCount });
    }

    if (totalTroopsSent <= 0) continue;

    // Apply CAS air support bonuses to attacker and defender
    const atkCasBonus = 1 + (casBonusMap.get(`${attackerId}::${toId}`) ?? 0);
    const defCasBonus = 1 + (casBonusMap.get(`${oldOwnerId}::${toId}`) ?? 0);
    totalAtkPower *= atkCasBonus;

    const initialDefTroops = toT.troops;
    const defSupplied = preSupply[toId] ?? true;
    const defPower =
      computeDefensePower(defender, initialDefTroops, toT.fortLevel, defender.capitalId === toId, toId, defSupplied) *
      defCasBonus;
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
      const wasCapital = defender.capitalId === toId;
      const ratio = defPower / Math.max(1, totalAtkPower);
      const survivors = Math.max(2, Math.round(totalTroopsSent * (1 - ratio * 0.72)));
      evacuateCapturedAircraft(next, toId, oldOwnerId, 0.5);
      toT.ownerId = attacker.id;
      toT.troops = survivors;
      toT.armor = Math.min(survivors, Math.round(totalArmorSent * (1 - ratio * 0.5)));
      toT.marines = Math.min(survivors, Math.round(totalMarinesSent * (1 - ratio * 0.5)));
      toT.fortLevel = Math.max(0, toT.fortLevel - 1);
      toT.unrest = Math.min(100, (toT.unrest ?? 0) + 38);
      toT.autoMarchToRally = false;
      adjustWarScore(next, attacker.id, oldOwnerId, wasCapital ? 22 : 8);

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
      adjustWarScore(next, oldOwnerId, attacker.id, 3);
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

  // 2c. Resolve Single-Occupant Maritime & Naval Operations (Embark -> Sail & Naval Conflicts -> Amphibious Disembark)
  const allNavalOrders: PendingNavalOrder[] = [...(next.pendingNavalOrders ?? []), ...ai.navalOrders];
  next.pendingNavalOrders = [];

  // (i) Embark troops onto docked ships
  for (const ord of allNavalOrders) {
    if (ord.kind !== 'embark') continue;
    const fromT = next.territories[ord.fromId];
    const fleet = next.seaZones[ord.toId];
    if (!fromT || !fleet || fleet.ownerId !== ord.nationId || fleet.ships <= 0) continue;
    const freeCap = Math.max(0, fleet.ships * SHIP_TRANSPORT_CAPACITY - fleet.embarkedTroops);
    const send = deductSourceTroops(fromT, ord.nationId, Math.min(ord.troops, freeCap));
    if (send <= 0) continue;
    fleet.embarkedTroops += send;
  }

  // (ii) Collect sailing departures (single-occupant movement, merges, meeting engagements & hostile naval assaults)
  interface SailBatch {
    nationId: string;
    fromId: string;
    toId: string;
    ships: number;
    embarkedTroops: number;
  }
  const incomingByDest = new Map<string, SailBatch[]>();

  for (const ord of allNavalOrders) {
    if (ord.kind !== 'sail') continue;
    const fleet = next.seaZones[ord.fromId];
    if (!fleet || fleet.ownerId !== ord.nationId || fleet.ships <= 0) continue;
    if (!getSeaZoneNeighbors(ord.fromId).includes(ord.toId)) continue;
    const moveShips = Math.min(ord.ships, fleet.ships);
    if (moveShips <= 0) continue;
    const moveTroops = Math.min(ord.troops, fleet.embarkedTroops, moveShips * SHIP_TRANSPORT_CAPACITY);

    fleet.ships -= moveShips;
    fleet.embarkedTroops -= moveTroops;
    if (fleet.ships <= 0) next.seaZones[ord.fromId] = null;

    let list = incomingByDest.get(ord.toId);
    if (!list) {
      list = [];
      incomingByDest.set(ord.toId, list);
    }
    list.push({
      nationId: ord.nationId,
      fromId: ord.fromId,
      toId: ord.toId,
      ships: moveShips,
      embarkedTroops: moveTroops,
    });
  }

  // Helper to return a displaced fleet to its origin sea zone (or nearest empty neighbor)
  const bounceFleet = (batch: SailBatch) => {
    const returnZones = [batch.fromId, ...getSeaZoneNeighbors(batch.fromId)];
    for (const rId of returnZones) {
      const occ = next.seaZones[rId];
      if (!occ) {
        next.seaZones[rId] = { ownerId: batch.nationId, ships: batch.ships, embarkedTroops: batch.embarkedTroops };
        return;
      }
      if (occ.ownerId === batch.nationId) {
        occ.ships += batch.ships;
        occ.embarkedTroops += batch.embarkedTroops;
        return;
      }
    }
    // Last resort: disembark troops to capital if possible, ships scuttled
    const n = next.nations[batch.nationId];
    if (n?.capitalId && next.territories[n.capitalId] && batch.embarkedTroops > 0) {
      next.territories[n.capitalId].troops += batch.embarkedTroops;
    }
  };

  // Resolve arrivals per destination sea zone
  for (const [toId, batches] of incomingByDest.entries()) {
    const szName = WORLD_MAP.seaZoneById[toId]?.name ?? toId;

    // Group incoming fleets by nation (coordinating multi-sea-zone naval assaults)
    const byNation = new Map<string, { ships: number; embarkedTroops: number; sources: SailBatch[] }>();
    for (const b of batches) {
      let grp = byNation.get(b.nationId);
      if (!grp) {
        grp = { ships: 0, embarkedTroops: 0, sources: [] };
        byNation.set(b.nationId, grp);
      }
      grp.ships += b.ships;
      grp.embarkedTroops += b.embarkedTroops;
      grp.sources.push(b);
    }

    // Current occupant (may be null)
    let occupant = next.seaZones[toId];

    // First merge any reinforcements arriving for the current occupant
    if (occupant && byNation.has(occupant.ownerId)) {
      const ownReinforce = byNation.get(occupant.ownerId)!;
      occupant.ships += ownReinforce.ships;
      occupant.embarkedTroops += ownReinforce.embarkedTroops;
      byNation.delete(occupant.ownerId);
    }

    // Process remaining competing nations one by one
    const challengers = Array.from(byNation.entries()).sort((a, b) => b[1].ships - a[1].ships);
    for (const [challengerId, grp] of challengers) {
      const chNation = next.nations[challengerId];
      if (!chNation || chNation.isEliminated) continue;

      if (!occupant) {
        // Claim empty sea zone
        occupant = {
          ownerId: challengerId,
          ships: grp.ships,
          embarkedTroops: grp.embarkedTroops,
        };
        next.seaZones[toId] = occupant;
        continue;
      }

      if (occupant.ownerId === challengerId) {
        occupant.ships += grp.ships;
        occupant.embarkedTroops += grp.embarkedTroops;
        continue;
      }

      const defNation = next.nations[occupant.ownerId];
      if (!defNation || defNation.isEliminated) {
        occupant = { ownerId: challengerId, ships: grp.ships, embarkedTroops: grp.embarkedTroops };
        next.seaZones[toId] = occupant;
        continue;
      }

      if (!chNation.atWarWith.includes(occupant.ownerId)) {
        // Peaceful/allied collision: bounce challenger back
        for (const src of grp.sources) bounceFleet(src);
        continue;
      }

      // Naval Battle (Assault into occupied sea zone OR Meeting Engagement in contested empty waters)
      const atkPower = computeNavalPower(chNation, grp.ships);
      const defPower = computeNavalPower(defNation, occupant.ships);
      const chWins = atkPower >= defPower;
      const ratio = Math.min(atkPower, defPower) / Math.max(1, Math.max(atkPower, defPower));

      const defShipsLost = occupant.ships;
      const defTroopsLost = occupant.embarkedTroops;
      const atkShipsLost = grp.ships;
      const atkTroopsLost = grp.embarkedTroops;

      for (const src of grp.sources) {
        next.lastTurnNavalBattles?.push({
          id: `nbat-${src.fromId}-${toId}-${challengerId}-${occupant.ownerId}`,
          fromId: src.fromId,
          toId,
          kind: 'naval_battle',
          attackerId: challengerId,
          defenderId: occupant.ownerId,
          won: chWins,
          color: chWins ? chNation.color : defNation.color,
        });
      }

      if (chWins) {
        const survivingShips = Math.max(1, Math.round(grp.ships * (1 - ratio * 0.65)));
        const survivingTroops = Math.min(grp.embarkedTroops, survivingShips * getShipTransportCapacity(chNation));
        const loserName = defNation.name;
        const loserId = occupant.ownerId;
        occupant = { ownerId: challengerId, ships: survivingShips, embarkedTroops: survivingTroops };
        next.seaZones[toId] = occupant;
        adjustWarScore(next, challengerId, loserId, 4);

        if (chNation.isPlayer || defNation.isPlayer) {
          addEvent(
            next,
            'war',
            `Naval Battle of ${szName}: ${chNation.name} (${atkShipsLost} ships) sank ${loserName}'s fleet (${defShipsLost} ships${defTroopsLost > 0 ? `, ${defTroopsLost} troops lost` : ''}) and seized the waters!`,
            [challengerId, loserId]
          );
        }
      } else {
        const survivingShips = Math.max(1, Math.round(occupant.ships * (1 - ratio * 0.65)));
        occupant.ships = survivingShips;
        occupant.embarkedTroops = Math.min(occupant.embarkedTroops, survivingShips * getShipTransportCapacity(defNation));
        adjustWarScore(next, occupant.ownerId, challengerId, 4);

        if (chNation.isPlayer || defNation.isPlayer) {
          addEvent(
            next,
            'war',
            `Naval Battle of ${szName}: ${defNation.name} (${defShipsLost} ships) repelled and sank ${chNation.name}'s fleet (${atkShipsLost} ships${atkTroopsLost > 0 ? `, ${atkTroopsLost} troops lost` : ''}).`,
            [challengerId, occupant.ownerId]
          );
        }
      }
    }
  }

  // (iii) Resolve amphibious disembarks, Army Pass coastal landings, overseas colonization & naval invasions
  for (const ord of allNavalOrders) {
    if (ord.kind !== 'disembark') continue;
    const fleet = next.seaZones[ord.fromId];
    const toT = next.territories[ord.toId];
    const attacker = next.nations[ord.nationId];
    if (!fleet || fleet.ownerId !== ord.nationId || fleet.embarkedTroops <= 0 || !toT || !attacker) continue;
    const sendTroops = Math.min(ord.troops, fleet.embarkedTroops);
    if (sendTroops <= 0) continue;

    fleet.embarkedTroops -= sendTroops;
    const tName = WORLD_MAP.byId[ord.toId]?.name ?? ord.toId;

    if (toT.ownerId === ord.nationId) {
      toT.troops += sendTroops;
      continue;
    }

    if (toT.ownerId !== null && hasMilitaryAccess(next, ord.nationId, toT.ownerId)) {
      if (!toT.stationedArmies) toT.stationedArmies = {};
      toT.stationedArmies[ord.nationId] = (toT.stationedArmies[ord.nationId] ?? 0) + sendTroops;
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
      const wasCap = defender.capitalId === ord.toId;
      const ratio = defPower / Math.max(1, atkPower);
      evacuateCapturedAircraft(next, ord.toId, oldOwnerId, 0.5);
      toT.ownerId = attacker.id;
      toT.troops = Math.max(2, Math.round(sendTroops * (1 - ratio * 0.72)));
      toT.fortLevel = Math.max(0, toT.fortLevel - 1);
      toT.unrest = Math.min(100, (toT.unrest ?? 0) + 38);
      toT.autoMarchToRally = false;
      adjustWarScore(next, attacker.id, oldOwnerId, wasCap ? 22 : 8);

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

  // 2d. Post-Combat Supply Attrition
  const postSupply = computeSupplyMap(next);
  let playerUnsuppliedCount = 0;
  for (const t of Object.values(next.territories)) {
    if (!t.ownerId || postSupply[t.id]) continue;
    const owner = next.nations[t.ownerId];
    if (!owner || owner.isEliminated) continue;
    const attrRate = getTechBranches(owner).land >= 4 ? 0.06 : 0.12;
    const loss = Math.floor(t.troops * attrRate);
    if (loss > 0) t.troops = Math.max(1, t.troops - loss);
    t.unrest = Math.min(100, (t.unrest ?? 0) + 6);
    if (owner.isPlayer) playerUnsuppliedCount++;
  }
  if (playerUnsuppliedCount > 0) {
    addEvent(
      next,
      'system',
      `Supply Alert: ${playerUnsuppliedCount} of your province${playerUnsuppliedCount > 1 ? 's are' : ' is'} encircled / cut off and suffering attrition!`,
      [next.playerNationId]
    );
  }

  // 3. Economy, reparations, war exhaustion, stability, unrest & vassal loyalty drift (O(P) ownership index)
  const ownershipIndex = buildOwnershipIndex(next);
  for (const nation of Object.values(next.nations)) {
    if (nation.isEliminated) continue;
    const owned = ownershipIndex.get(nation.id) ?? [];
    if (owned.length === 0) {
      nation.isEliminated = true;
      for (const [szId, occ] of Object.entries(next.seaZones)) {
        if (occ && occ.ownerId === nation.id) next.seaZones[szId] = null;
      }
      continue;
    }

    // Expire old reparations
    if (nation.reparations && nation.reparations.length > 0) {
      nation.reparations = nation.reparations.filter((r) => r.untilTurn >= next.turn);
    }

    const econ = getNationEconomy(next, nation.id, ownershipIndex);
    nation.treasury = Math.max(0, nation.treasury + econ.netIncome);
    nation.manpower = Math.min(2400, nation.manpower + econ.manpowerGain);

    // War exhaustion & stability drift
    const curWE = nation.warExhaustion ?? 0;
    if (nation.atWarWith.length > 0) {
      nation.warExhaustion = Math.min(100, curWE + (nation.traits.includes('iron_discipline') ? 2 : 3));
    } else {
      nation.warExhaustion = Math.max(0, curWE - 5);
    }
    if ((nation.warExhaustion ?? 0) >= 40) {
      const stabDrop = (nation.warExhaustion ?? 0) >= 75 ? 3 : (nation.warExhaustion ?? 0) >= 55 ? 2 : 1;
      nation.stability = Math.max(5, nation.stability - stabDrop);
    } else if (nation.atWarWith.length === 0) {
      nation.stability = Math.min(100, nation.stability + 2);
    }

    // Slight passive garrison reinforcement in capital if treasury healthy
    if (nation.capitalId && next.territories[nation.capitalId] && nation.manpower >= 4) {
      next.territories[nation.capitalId].troops += 2;
      nation.manpower -= 2;
    }

    // Province unrest drift
    for (const t of owned) {
      let drift = 0;
      if (t.coreNationId && t.coreNationId !== nation.id) drift += 3;
      if (nation.stability < 50) drift += Math.round((50 - nation.stability) * 0.12);
      if ((nation.warExhaustion ?? 0) >= 50) drift += 2;
      drift -= Math.min(10, Math.floor(t.troops / 4));
      if (t.fortLevel > 0) drift -= 3;
      if (nation.stability >= 75 && (!t.coreNationId || t.coreNationId === nation.id)) drift -= 3;
      t.unrest = Math.max(0, Math.min(100, (t.unrest ?? 0) + drift));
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

  // 3b. Separatist Rebellions (unrest >= 85) — Historical movements with occasional provincial revolts
  const rebelliousRoots = Object.values(next.territories).filter((t) => {
    if (!t.ownerId || (t.unrest ?? 0) < 85) return false;
    const owner = next.nations[t.ownerId];
    if (!owner || owner.isEliminated || owner.capitalId === t.id) return false;
    return (ownershipIndex.get(t.ownerId)?.length ?? 0) > 1;
  });

  const handledRebelIds = new Set<string>();
  for (const rootRef of rebelliousRoots) {
    const root = next.territories[rootRef.id];
    if (!root || handledRebelIds.has(root.id) || !root.ownerId) continue;
    const oldOwnerId = root.ownerId;
    const oldOwner = next.nations[oldOwnerId];
    if (!oldOwner || oldOwner.isEliminated) continue;

    const staticRoot = WORLD_MAP.byId[root.id];
    const coreId = root.coreNationId;
    const canReviveCore = Boolean(coreId && coreId !== oldOwnerId && next.nations[coreId]?.isEliminated);
    const histDef = findMatchingHistoricalRebellion(next, root.id, oldOwner);

    const cluster = [root];
    handledRebelIds.add(root.id);
    let rebelId: string;
    let headline = '';

    if (canReviveCore && coreId && (!histDef || Math.random() < 0.75)) {
      // Revive conquered historical/core nation
      for (const nid of getAllNeighbors(root.id)) {
        if (cluster.length >= 3) break;
        const nt = next.territories[nid];
        if (!nt || handledRebelIds.has(nid) || nt.ownerId !== oldOwnerId) continue;
        if (oldOwner.capitalId === nid || (nt.unrest ?? 0) < 55) continue;
        cluster.push(nt);
        handledRebelIds.add(nid);
      }
      rebelId = coreId;
      const revived = next.nations[rebelId];
      revived.isEliminated = false;
      revived.overlordId = null;
      revived.capitalId = root.id;
      revived.stability = 80;
      revived.warExhaustion = 0;
      revived.treasury = Math.max(revived.treasury, 180);
      revived.manpower = Math.max(revived.manpower, 110);
      headline = `INDEPENDENCE UPRISING! ${revived.name} rose against ${oldOwner.name} (${cluster.length} province${cluster.length > 1 ? 's' : ''})!`;
    } else if (histDef && Math.random() < 0.8) {
      // Historical rebellion / independence movement across its real homeland
      const rootNeighbors = new Set(getAllNeighbors(root.id));
      const candidates = Object.values(next.territories)
        .filter((nt) => {
          if (handledRebelIds.has(nt.id) || nt.ownerId !== oldOwnerId) return false;
          if (oldOwner.capitalId === nt.id) return false;
          if ((nt.unrest ?? 0) < 35) return false;
          return matchesRebellionProvince(histDef, WORLD_MAP.byId[nt.id]);
        })
        .sort((a, b) => {
          const aAdj = rootNeighbors.has(a.id) ? 1 : 0;
          const bAdj = rootNeighbors.has(b.id) ? 1 : 0;
          if (bAdj !== aAdj) return bAdj - aAdj;
          return (b.unrest ?? 0) - (a.unrest ?? 0);
        });

      for (const nt of candidates) {
        if (cluster.length >= 5) break;
        cluster.push(nt);
        handledRebelIds.add(nt.id);
      }

      rebelId = `HREB_${histDef.id.toUpperCase()}`;
      const existing = next.nations[rebelId];
      if (existing) {
        existing.isEliminated = false;
        existing.overlordId = null;
        existing.capitalId = root.id;
        existing.stability = 82;
        existing.warExhaustion = 0;
        existing.treasury = Math.max(existing.treasury, 200);
        existing.manpower = Math.max(existing.manpower, 130);
      } else {
        next.nations[rebelId] = {
          id: rebelId,
          name: histDef.name,
          color: histDef.color,
          flag: histDef.flag,
          government: histDef.government,
          motto: histDef.motto,
          traits: [],
          capitalId: root.id,
          treasury: 200,
          manpower: 130,
          techLevel: Math.max(1, oldOwner.techLevel - 1),
          techBranches: { ...getTechBranches(oldOwner) },
          stability: 82,
          warExhaustion: 0,
          nukes: 0,
          reparations: [],
          formedIds: [],
          isPlayer: false,
          isEliminated: false,
          overlordId: null,
          tributeRate: 0.25,
          loyalty: 75,
          vassalStance: 'supportive',
          syncColorWithOverlord: false,
          allies: [],
          atWarWith: [],
          truces: {},
          tradePacts: [],
          militaryAccess: [],
          relations: {},
          aiPersonality: 'defensive',
        };
      }
      headline = `HISTORICAL UPRISING — ${histDef.uprisingTitle}! ${histDef.name} rose against ${oldOwner.name} (${cluster.length} province${cluster.length > 1 ? 's' : ''})!`;
    } else {
      // Occasional local provincial revolt
      for (const nid of getAllNeighbors(root.id)) {
        if (cluster.length >= 3) break;
        const nt = next.territories[nid];
        if (!nt || handledRebelIds.has(nid) || nt.ownerId !== oldOwnerId) continue;
        if (oldOwner.capitalId === nid || (nt.unrest ?? 0) < 55) continue;
        cluster.push(nt);
        handledRebelIds.add(nid);
      }
      rebelId = `REB_${next.turn}_${root.id}`.toUpperCase();
      if (next.nations[rebelId]) continue;
      const rebelName = staticRoot?.name ? `Free ${staticRoot.name}` : `Rebels of ${staticRoot?.countryName ?? 'Province'}`;
      const hueShift = (root.id.charCodeAt(0) * 47 + next.turn * 29) % 360;
      const rebelColor = `hsl(${hueShift}, 65%, 45%)`;
      next.nations[rebelId] = {
        id: rebelId,
        name: rebelName,
        color: rebelColor,
        flag: {
          kind: 'niemela',
          id: staticRoot?.regionFlagId ?? staticRoot?.countryIso2 ?? 'UN',
          name: rebelName,
        },
        government: 'republic',
        motto: 'Liberty or Death',
        traits: [],
        capitalId: root.id,
        treasury: 160,
        manpower: 100,
        techLevel: Math.max(1, oldOwner.techLevel - 1),
        techBranches: { ...getTechBranches(oldOwner) },
        stability: 80,
        warExhaustion: 0,
        nukes: 0,
        reparations: [],
        formedIds: [],
        isPlayer: false,
        isEliminated: false,
        overlordId: null,
        tributeRate: 0.25,
        loyalty: 75,
        vassalStance: 'supportive',
        syncColorWithOverlord: false,
        allies: [],
        atWarWith: [],
        truces: {},
        tradePacts: [],
        militaryAccess: [],
        relations: {},
        aiPersonality: 'defensive',
      };
      headline = `UPRISING! ${rebelName} rose in rebellion against ${oldOwner.name} (${cluster.length} province${cluster.length > 1 ? 's' : ''})!`;
    }

    const sumEcon = cluster.reduce((acc, c) => acc + c.economy, 0);
    const perGarrison = Math.max(12, Math.round((sumEcon * 2.2) / cluster.length));
    for (const c of cluster) {
      c.ownerId = rebelId;
      c.unrest = 0;
      c.troops = perGarrison;
      c.autoMarchToRally = false;
    }

    next = declareWar(next, rebelId, oldOwnerId, true);
    addEvent(next, 'rebellion', headline, [rebelId, oldOwnerId], root.id);
  }

  // 3c. Civil Wars (large, exhausted, unstable empires)
  const currentYear = getCurrentYear(next);
  for (const nation of Object.values(next.nations)) {
    if (nation.isEliminated || nation.overlordId) continue;
    const owned = Object.values(next.territories).filter((t) => t.ownerId === nation.id);
    if (owned.length < 6) continue;
    if (nation.stability > 22 || (nation.warExhaustion ?? 0) < 55) continue;
    if (next.turn - (nation.lastCivilWarTurn ?? -99) < 10) continue;
    if (Math.random() >= 0.2) continue;

    const nonCap = owned.filter((t) => t.id !== nation.capitalId);
    if (nonCap.length < 2) continue;
    const seed = nonCap[Math.floor(Math.random() * nonCap.length)];
    const targetSize = Math.max(2, Math.floor(owned.length * 0.3));
    const cwProvs = [seed];
    const cwSet = new Set<string>([seed.id]);
    for (let i = 0; i < cwProvs.length && cwProvs.length < targetSize; i++) {
      for (const nid of getAllNeighbors(cwProvs[i].id)) {
        if (cwProvs.length >= targetSize || cwSet.has(nid)) continue;
        const nt = next.territories[nid];
        if (nt && nt.ownerId === nation.id && nt.id !== nation.capitalId) {
          cwSet.add(nid);
          cwProvs.push(nt);
        }
      }
    }

    const cwId = `CW_${next.turn}_${nation.id}`.toUpperCase();
    if (next.nations[cwId]) continue;
    const cwMeta = getHistoricalCivilWarName(nation, currentYear);
    const cwName = cwMeta.name;
    next.nations[cwId] = {
      ...nation,
      id: cwId,
      name: cwName,
      government: cwMeta.government,
      motto: cwMeta.motto,
      color: deriveVassalColor(nation.color, 2),
      flag: {
        kind: 'custom',
        name: cwName,
        config: {
          layout: 'horizontal-tricolor',
          primaryColor: '#b91c1c',
          secondaryColor: '#f8fafc',
          tertiaryColor: '#1e293b',
          emblem: 'star',
          emblemColor: '#fbbf24',
          emblemScale: 1.0,
        },
      },
      capitalId: seed.id,
      treasury: Math.round(nation.treasury * 0.35),
      manpower: Math.round(nation.manpower * 0.4),
      stability: 75,
      warExhaustion: 15,
      nukes: 0,
      reparations: [],
      formedIds: [],
      isPlayer: false,
      allies: [],
      atWarWith: [],
      truces: {},
      tradePacts: [],
      militaryAccess: [],
      relations: {},
      aiPersonality: 'expansionist',
    };
    for (const cp of cwProvs) {
      cp.ownerId = cwId;
      cp.unrest = 0;
      cp.autoMarchToRally = false;
      cp.troops = Math.max(8, cp.troops);
    }
    nation.lastCivilWarTurn = next.turn;
    nation.stability = 45;
    next = declareWar(next, cwId, nation.id, true);
    addEvent(
      next,
      'rebellion',
      `CIVIL WAR! ${cwName} broke away from ${nation.name} with ${cwProvs.length} provinces!`,
      [cwId, nation.id],
      seed.id
    );
  }

  next.turn += 1;

  // 4. Record delta history snapshot for Timelapse & World Ledger Graphs
  const history = next.history ?? [];
  const prevOwners = reconstructOwnersAtTurn(history, history.length - 1, WORLD_MAP.territories.length);
  const changes: [number, string | null][] = [];
  const allStats: Record<string, { provinces: number; troops: number; economy: number }> = {};

  for (let i = 0; i < WORLD_MAP.territories.length; i++) {
    const tid = WORLD_MAP.territories[i].id;
    const ts = next.territories[tid];
    const oid = ts?.ownerId ?? null;
    if (oid !== prevOwners[i]) {
      changes.push([i, oid]);
    }
    if (oid) {
      const s = allStats[oid] ?? { provinces: 0, troops: 0, economy: 0 };
      s.provinces += 1;
      s.troops += ts.troops;
      s.economy += ts.economy;
      allStats[oid] = s;
    }
  }
  const topEntries = Object.entries(allStats)
    .sort((a, b) => b[1].provinces - a[1].provinces)
    .slice(0, 12);
  const snapStats: TurnHistoryEntry['stats'] = {};
  for (const [nid, st] of topEntries) snapStats[nid] = st;
  if (allStats[next.playerNationId]) snapStats[next.playerNationId] = allStats[next.playerNationId];

  next.history = [
    ...history,
    {
      turn: next.turn,
      date: formatGameDate(next.startYear, next.turn, next.monthsPerTurn),
      changes,
      stats: snapStats,
    },
  ];

  return checkVictory(next);
}
