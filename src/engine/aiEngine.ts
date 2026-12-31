import type {
  DiplomaticOfferKind,
  GameState,
  PendingAirOrder,
  PendingNavalOrder,
  PendingOrder,
  RegionExchangeProposal,
  TechBranchId,
} from '../types/game';
import { WORLD_MAP, getAllNeighbors, getSeaZoneNeighbors, isSeaCrossing } from '../data/worldMap';
import {
  buildOwnershipIndex,
  getAirbaseBuildCost,
  getAirbaseCapacity,
  getAircraftBuildCost,
  getBranchUpgradeCost,
  getNationTotalAircraft,
  getNationTotalShips,
  getShipBuildCost,
  getTechBranches,
  getTechUpgradeCost,
  hasMilitaryAccess,
  isInAirRange,
} from './selectors';

export interface AiDiplomaticProposal {
  fromId: string;
  toId: string;
  kind: DiplomaticOfferKind;
  summary: string;
  exchange?: RegionExchangeProposal;
}

export interface AiTurnDecision {
  orders: PendingOrder[];
  navalOrders: PendingNavalOrder[];
  airOrders: PendingAirOrder[];
  shipBuilds: { territoryId: string; seaZoneId: string; count: number; costGold: number; costManpower: number }[];
  airbaseBuilds: { territoryId: string; cost: number }[];
  aircraftBuilds: { territoryId: string; count: number; costGold: number; costManpower: number }[];
  recruits: { territoryId: string; amount: number; costGold: number }[];
  builds: { territoryId: string; kind: 'economy' | 'barracks' | 'fort'; cost: number }[];
  branchUpgrades: { nationId: string; branch: TechBranchId; cost: number }[];
  suppressUnrest: { territoryId: string }[];
  techUpgrade: boolean;
  declareWars: { attackerId: string; targetId: string }[];
  makePeaces: { nationA: string; nationB: string }[];
  revokeAccess: { actorId: string; targetId: string }[];
  diplomaticProposals: AiDiplomaticProposal[];
}

export function computeAiDecisions(state: GameState): AiTurnDecision {
  const orders: PendingOrder[] = [];
  const navalOrders: PendingNavalOrder[] = [];
  const airOrders: PendingAirOrder[] = [];
  const shipBuilds: AiTurnDecision['shipBuilds'] = [];
  const airbaseBuilds: AiTurnDecision['airbaseBuilds'] = [];
  const aircraftBuilds: AiTurnDecision['aircraftBuilds'] = [];
  const recruits: AiTurnDecision['recruits'] = [];
  const builds: AiTurnDecision['builds'] = [];
  const branchUpgrades: AiTurnDecision['branchUpgrades'] = [];
  const suppressUnrest: AiTurnDecision['suppressUnrest'] = [];
  const declareWars: AiTurnDecision['declareWars'] = [];
  const makePeaces: AiTurnDecision['makePeaces'] = [];
  const revokeAccess: AiTurnDecision['revokeAccess'] = [];
  const diplomaticProposals: AiTurnDecision['diplomaticProposals'] = [];

  const ownership = buildOwnershipIndex(state);
  const troopTotals = new Map<string, number>();
  for (const [nid, list] of ownership.entries()) {
    let s = 0;
    for (const t of list) s += t.troops;
    troopTotals.set(nid, s);
  }

  const nations = Object.values(state.nations);
  const aggressionBoost = state.difficulty === 'hard' ? 1.2 : state.difficulty === 'relaxed' ? 0.8 : 1.0;
  let playerOffersThisTurn = 0;
  const maxPlayerOffersPerTurn = 2;

  for (const nation of nations) {
    if ((!state.observerMode && nation.isPlayer) || nation.isEliminated) continue;

    const owned = ownership.get(nation.id) ?? [];
    if (owned.length === 0) continue;

    let treasury = nation.treasury;
    let manpower = nation.manpower;
    const isVassal = Boolean(nation.overlordId);

    // Suppress rebellious provinces when affordable
    if (treasury >= 25 && manpower >= 5) {
      const restive = owned.find((t) => (t.unrest ?? 0) >= 65);
      if (restive) {
        treasury -= 25;
        manpower -= 5;
        suppressUnrest.push({ territoryId: restive.id });
      }
    }

    // Invest in 4-branch tech tree
    const branches = getTechBranches(nation);
    if (Math.random() < 0.22) {
      const branchKeys: TechBranchId[] = ['land', 'naval', 'air', 'industry'];
      const pick = branchKeys[Math.floor(Math.random() * branchKeys.length)];
      if (branches[pick] < 5) {
        const bCost = getBranchUpgradeCost(nation, pick);
        if (treasury >= bCost + 110) {
          treasury -= bCost;
          branchUpgrades.push({ nationId: nation.id, branch: pick, cost: bCost });
        }
      }
    }

    const techCost = getTechUpgradeCost(nation);
    if (treasury >= techCost + 110 && nation.techLevel < 6 && Math.random() < 0.15) {
      treasury -= techCost;
    }

    if (treasury >= 130) {
      const target = owned[Math.floor(Math.random() * owned.length)];
      if (target.economy < 14 && Math.random() < 0.42) {
        const cost = 55 + target.economy * 8;
        if (treasury >= cost) {
          treasury -= cost;
          builds.push({ territoryId: target.id, kind: 'economy', cost });
        }
      } else if (target.fortLevel < 3 && Math.random() < 0.24) {
        const cost = 65 + target.fortLevel * 30;
        if (treasury >= cost) {
          treasury -= cost;
          builds.push({ territoryId: target.id, kind: 'fort', cost });
        }
      } else if (target.barracks < 3 && Math.random() < 0.24) {
        const cost = 70 + target.barracks * 25;
        if (treasury >= cost) {
          treasury -= cost;
          builds.push({ territoryId: target.id, kind: 'barracks', cost });
        }
      }
    }

    if (treasury >= 30 && manpower >= 10) {
      const frontline = owned.filter((t) =>
        getAllNeighbors(t.id).some((nid) => {
          const nOwner = state.territories[nid]?.ownerId;
          return Boolean(nOwner && nation.atWarWith.includes(nOwner));
        })
      );
      const pickList = frontline.length > 0 ? frontline : owned;
      const recruitTarget = pickList[Math.floor(Math.random() * pickList.length)];
      const maxBuy = Math.min(manpower, Math.floor((treasury * 0.5) / 2), 28);
      if (maxBuy >= 5) {
        treasury -= maxBuy * 2;
        manpower -= maxBuy;
        recruits.push({ territoryId: recruitTarget.id, amount: maxBuy, costGold: maxBuy * 2 });
      }
    }

    // Frontier colonization into adjacent unclaimed land
    const isDefensiveVassal = isVassal && nation.vassalStance === 'defensive';
    if (!isDefensiveVassal) {
      const colonizeChance =
        nation.aiPersonality === 'expansionist'
          ? 0.45
          : nation.aiPersonality === 'balanced'
            ? 0.3
            : nation.aiPersonality === 'mercantile'
              ? 0.22
              : 0.12;
      let expeditions = 0;
      for (const t of owned) {
        if (expeditions >= 2) break;
        if (t.troops < 10) continue;
        const unclaimedNeighbors = getAllNeighbors(t.id).filter(
          (nid) => state.territories[nid]?.ownerId === null
        );
        if (unclaimedNeighbors.length > 0 && Math.random() < colonizeChance) {
          const toId = unclaimedNeighbors[Math.floor(Math.random() * unclaimedNeighbors.length)];
          const sendTroops = Math.min(t.troops - 1, Math.max(4, Math.floor(t.troops * 0.45)));
          if (sendTroops >= 4) {
            orders.push({
              id: `ai-col-${nation.id}-${t.id}-${toId}`,
              nationId: nation.id,
              fromId: t.id,
              toId,
              troops: sendTroops,
              isSeaCrossing: isSeaCrossing(t.id, toId),
            });
            expeditions++;
          }
        }
      }
    }

    // --- REACTIVE AI DIPLOMACY (revoke access & honor alliances) ---
    for (const accId of nation.militaryAccess ?? []) {
      const partner = state.nations[accId];
      if (!partner || partner.isEliminated) continue;
      if (nation.overlordId === accId || partner.overlordId === nation.id) continue;
      const attackingAlly = nation.allies.some((aId) => partner.atWarWith.includes(aId));
      const attackingOverlord = Boolean(nation.overlordId && partner.atWarWith.includes(nation.overlordId));
      if (attackingAlly || attackingOverlord) {
        revokeAccess.push({ actorId: nation.id, targetId: accId });
      }
    }

    if (!isVassal && state.turn > 1) {
      for (const allyId of nation.allies) {
        const ally = state.nations[allyId];
        if (!ally || ally.isEliminated) continue;
        for (const enemyId of ally.atWarWith) {
          if (enemyId === nation.id || nation.atWarWith.includes(enemyId)) continue;
          if (nation.allies.includes(enemyId)) continue;
          const enemy = state.nations[enemyId];
          if (!enemy || enemy.isEliminated) continue;
          if ((nation.relations[allyId] ?? 0) >= 25 && Math.random() < 0.35) {
            declareWars.push({ attackerId: nation.id, targetId: enemyId });
            break;
          }
        }
      }
    }

    if (!isVassal && nation.atWarWith.length === 0 && state.turn > 2) {
      const warChance =
        (nation.aiPersonality === 'expansionist' ? 0.08 : nation.aiPersonality === 'balanced' ? 0.035 : 0.012) *
        aggressionBoost;
      if (Math.random() < warChance) {
        const borderEnemies: string[] = [];
        for (const t of owned) {
          for (const nid of getAllNeighbors(t.id)) {
            const otherId = state.territories[nid]?.ownerId;
            if (!otherId || otherId === nation.id) continue;
            const other = state.nations[otherId];
            if (!other || other.isEliminated || other.overlordId === nation.id) continue;
            if (nation.allies.includes(otherId)) continue;
            if ((nation.truces[otherId] ?? 0) >= state.turn) continue;
            borderEnemies.push(otherId);
          }
        }
        if (borderEnemies.length > 0) {
          const targetId = borderEnemies[Math.floor(Math.random() * borderEnemies.length)];
          const ourStr = troopTotals.get(nation.id) ?? 0;
          const theirStr = troopTotals.get(targetId) ?? 0;
          if (ourStr >= theirStr * 0.9) {
            declareWars.push({ attackerId: nation.id, targetId });
          }
        }
      }
    }

    // Peace offers (both AI <-> AI and AI -> Player inbox)
    if (nation.atWarWith.length > 0 && Math.random() < 0.16) {
      const enemyId = nation.atWarWith[0];
      const ourStr = troopTotals.get(nation.id) ?? 0;
      const theirStr = troopTotals.get(enemyId) ?? 0;
      if (state.nations[enemyId]?.isPlayer) {
        if (ourStr < theirStr * 0.55 && playerOffersThisTurn < maxPlayerOffersPerTurn) {
          diplomaticProposals.push({
            fromId: nation.id,
            toId: enemyId,
            kind: 'peace',
            summary: `${nation.name} offers a White Peace to end hostilities.`,
          });
          playerOffersThisTurn++;
        }
      } else if (ourStr < theirStr * 0.45) {
        makePeaces.push({ nationA: nation.id, nationB: enemyId });
      }
    }

    // --- PROACTIVE AI DIPLOMACY (Alliances, Army Pass Pacts, Trade Pacts, Region Exchanges) ---
    if (state.turn >= 2 && Math.random() < 0.16) {
      // Find bordering or friendly candidates
      const neighborsSet = new Set<string>();
      for (const t of owned) {
        for (const nid of getAllNeighbors(t.id)) {
          const o = state.territories[nid]?.ownerId;
          if (o && o !== nation.id && !state.nations[o]?.isEliminated) neighborsSet.add(o);
        }
      }
      const neighborIds = Array.from(neighborsSet).filter((id) => !nation.atWarWith.includes(id));

      // 1. Alliance proposal
      if (!isVassal && nation.allies.length < 3 && neighborIds.length > 0 && Math.random() < 0.35) {
        const allyCand = neighborIds.find((id) => {
          const other = state.nations[id];
          if (!other || other.overlordId || nation.allies.includes(id)) return false;
          const sharedEnemy = nation.atWarWith.some((e) => other.atWarWith.includes(e));
          return sharedEnemy || (other.relations[nation.id] ?? 0) >= 20;
        });
        if (allyCand) {
          const target = state.nations[allyCand];
          if (!target.isPlayer || playerOffersThisTurn < maxPlayerOffersPerTurn) {
            diplomaticProposals.push({
              fromId: nation.id,
              toId: allyCand,
              kind: 'alliance',
              summary: `${nation.name} proposes a Grand Alliance for mutual defense.`,
            });
            if (target.isPlayer) playerOffersThisTurn++;
          }
        }
      }

      // 2. Army Pass Pact proposal
      if (neighborIds.length > 0 && Math.random() < 0.35) {
        const passCand = neighborIds.find((id) => {
          const other = state.nations[id];
          if (!other || hasMilitaryAccess(state, nation.id, id)) return false;
          return nation.allies.includes(id) || (nation.atWarWith.length > 0 && (other.relations[nation.id] ?? 0) >= 10);
        });
        if (passCand) {
          const target = state.nations[passCand];
          if (!target.isPlayer || playerOffersThisTurn < maxPlayerOffersPerTurn) {
            diplomaticProposals.push({
              fromId: nation.id,
              toId: passCand,
              kind: 'military_access',
              summary: `${nation.name} requests a mutual Army Pass Pact to maneuver troops.`,
            });
            if (target.isPlayer) playerOffersThisTurn++;
          }
        }
      }

      // 3. Trade Pact proposal
      if (nation.tradePacts.length < 4 && treasury >= 140 && neighborIds.length > 0 && Math.random() < 0.3) {
        const tradeCand = neighborIds.find(
          (id) => !nation.tradePacts.includes(id) && (state.nations[id]?.relations[nation.id] ?? 0) >= 0
        );
        if (tradeCand) {
          const target = state.nations[tradeCand];
          if (!target.isPlayer || playerOffersThisTurn < maxPlayerOffersPerTurn) {
            diplomaticProposals.push({
              fromId: nation.id,
              toId: tradeCand,
              kind: 'trade_pact',
              summary: `${nation.name} proposes a mutually profitable Trade Pact (+14g/turn).`,
            });
            if (target.isPlayer) playerOffersThisTurn++;
          }
        }
      }

      // 4. Isolated Enclave Region Exchange proposal
      if (owned.length >= 3 && Math.random() < 0.25) {
        const enclave = owned.find(
          (t) =>
            t.id !== nation.capitalId &&
            !getAllNeighbors(t.id).some((nid) => state.territories[nid]?.ownerId === nation.id)
        );
        if (enclave) {
          const adjOwners = getAllNeighbors(enclave.id)
            .map((nid) => state.territories[nid]?.ownerId)
            .filter((oid): oid is string => Boolean(oid && oid !== nation.id && !nation.atWarWith.includes(oid)));
          const partnerId = adjOwners[0];
          const partner = partnerId ? state.nations[partnerId] : null;
          if (partner && !partner.isEliminated && (nation.allies.includes(partnerId) || partner.overlordId === nation.id || (partner.relations[nation.id] ?? 0) >= 10)) {
            const desiredProv = (ownership.get(partnerId) ?? []).find(
              (pt) =>
                pt.id !== partner.capitalId &&
                getAllNeighbors(pt.id).some((nid) => state.territories[nid]?.ownerId === nation.id)
            );
            const encName = WORLD_MAP.byId[enclave.id]?.name ?? enclave.id;
            const exchange: RegionExchangeProposal = desiredProv
              ? { giveTerritoryIds: [enclave.id], receiveTerritoryIds: [desiredProv.id], giveGold: 0, receiveGold: 0 }
              : { giveTerritoryIds: [enclave.id], receiveTerritoryIds: [], giveGold: 0, receiveGold: Math.min(partner.treasury, Math.max(40, enclave.economy * 16)) };
            if (exchange.receiveTerritoryIds.length > 0 || exchange.receiveGold >= 40) {
              if (!partner.isPlayer || playerOffersThisTurn < maxPlayerOffersPerTurn) {
                const summary = desiredProv
                  ? `${nation.name} offers ${encName} in exchange for ${WORLD_MAP.byId[desiredProv.id]?.name ?? desiredProv.id}.`
                  : `${nation.name} offers to sell the enclave of ${encName} for ${exchange.receiveGold}g.`;
                diplomaticProposals.push({
                  fromId: nation.id,
                  toId: partnerId,
                  kind: 'region_exchange',
                  summary,
                  exchange,
                });
                if (partner.isPlayer) playerOffersThisTurn++;
              }
            }
          }
        }
      }
    }

    // --- LAND WARFARE ---
    if (nation.atWarWith.length > 0) {
      for (const t of owned) {
        if (t.troops < 10) continue;
        const neighs = getAllNeighbors(t.id);
        const enemyTargets = neighs.filter((nid) => {
          const ownerId = state.territories[nid]?.ownerId;
          return Boolean(ownerId && nation.atWarWith.includes(ownerId));
        });

        if (enemyTargets.length > 0 && !isDefensiveVassal) {
          enemyTargets.sort((a, b) => (state.territories[a]?.troops ?? 0) - (state.territories[b]?.troops ?? 0));
          const targetId = enemyTargets[0];
          const targetState = state.territories[targetId];
          const sendTroops = Math.floor(t.troops * 0.72);
          if (targetState && sendTroops > targetState.troops * 0.95 && sendTroops >= 6) {
            orders.push({
              id: `ai-${nation.id}-${t.id}-${targetId}`,
              nationId: nation.id,
              fromId: t.id,
              toId: targetId,
              troops: sendTroops,
              isSeaCrossing: isSeaCrossing(t.id, targetId),
            });
          }
        } else if (enemyTargets.length === 0 && t.troops > 15 && owned.length > 1) {
          const friendlyFrontline = neighs.filter((nid) => {
            const nt = state.territories[nid];
            if (!nt || !nt.ownerId) return false;
            if (nt.ownerId !== nation.id && !hasMilitaryAccess(state, nation.id, nt.ownerId)) return false;
            return getAllNeighbors(nid).some((nn) => nation.atWarWith.includes(state.territories[nn]?.ownerId ?? ''));
          });
          if (friendlyFrontline.length > 0) {
            const toId = friendlyFrontline[0];
            orders.push({
              id: `ai-move-${nation.id}-${t.id}-${toId}`,
              nationId: nation.id,
              fromId: t.id,
              toId,
              troops: Math.floor(t.troops * 0.55),
              isSeaCrossing: isSeaCrossing(t.id, toId),
            });
          }
        }
      }
    }

    // --- AVIATION AI (1914+ or Tech Lv.2+) ---
    if (state.startYear >= 1914 || nation.techLevel >= 2) {
      const airbases = owned.filter((t) => (t.airbaseLevel ?? 0) > 0);
      if (airbases.length === 0 && nation.capitalId && treasury >= 180) {
        const capState = state.territories[nation.capitalId];
        if (capState && capState.ownerId === nation.id) {
          const abCost = getAirbaseBuildCost(nation, capState.airbaseLevel ?? 0);
          if (treasury >= abCost + 60) {
            treasury -= abCost;
            airbaseBuilds.push({ territoryId: capState.id, cost: abCost });
          }
        }
      } else if (airbases.length === 1 && owned.length >= 10 && treasury >= 260 && Math.random() < 0.15) {
        const hub = owned.find((t) => (t.airbaseLevel ?? 0) === 0 && t.id !== nation.capitalId);
        if (hub) {
          const abCost = getAirbaseBuildCost(nation, 0);
          if (treasury >= abCost + 80) {
            treasury -= abCost;
            airbaseBuilds.push({ territoryId: hub.id, cost: abCost });
          }
        }
      }

      const totalAir = getNationTotalAircraft(state, nation.id);
      const desiredAir = Math.min(12, Math.max(2, Math.floor(owned.length / 2)));
      if (airbases.length > 0 && totalAir < desiredAir && treasury >= 150 && manpower >= 12 && Math.random() < 0.28) {
        const base = airbases.find((t) => (t.aircraft ?? 0) < getAirbaseCapacity(t));
        if (base) {
          const room = getAirbaseCapacity(base) - (base.aircraft ?? 0);
          const count = Math.min(room, desiredAir - totalAir, treasury >= 230 ? 2 : 1);
          const acCost = getAircraftBuildCost(nation, count);
          if (count > 0 && treasury >= acCost.gold && manpower >= acCost.manpower) {
            treasury -= acCost.gold;
            manpower -= acCost.manpower;
            aircraftBuilds.push({ territoryId: base.id, count, costGold: acCost.gold, costManpower: acCost.manpower });
          }
        }
      }

      if (nation.atWarWith.length > 0 && !isDefensiveVassal) {
        for (const base of airbases) {
          const count = base.aircraft ?? 0;
          if (count < 1) continue;
          const enemyTargets = Object.values(state.territories)
            .filter(
              (t) =>
                t.ownerId &&
                nation.atWarWith.includes(t.ownerId) &&
                isInAirRange(base.id, t.id, nation)
            )
            .sort((a, b) => b.troops - a.troops);
          if (enemyTargets.length === 0) continue;

          const primaryTarget = enemyTargets[0];
          const bombTarget = enemyTargets.find((t) => t.fortLevel >= 1 || (t.airbaseLevel ?? 0) >= 1);
          if (count >= 3 && bombTarget && Math.random() < 0.4) {
            const esc = Math.max(1, Math.floor(count * 0.4));
            const strike = count - esc;
            airOrders.push({
              id: `ai-asup-${nation.id}-${base.id}-${bombTarget.id}`,
              nationId: nation.id,
              kind: 'air_superiority',
              fromId: base.id,
              toId: bombTarget.id,
              aircraft: esc,
            });
            airOrders.push({
              id: `ai-bomb-${nation.id}-${base.id}-${bombTarget.id}`,
              nationId: nation.id,
              kind: 'strat_bomb',
              fromId: base.id,
              toId: bombTarget.id,
              aircraft: strike,
            });
          } else {
            airOrders.push({
              id: `ai-cas-${nation.id}-${base.id}-${primaryTarget.id}`,
              nationId: nation.id,
              kind: 'cas',
              fromId: base.id,
              toId: primaryTarget.id,
              aircraft: count,
            });
          }
        }
      }
    }

    // --- NAVAL AI (single-occupant sea zones) ---
    const coastalOwned = owned.filter((t) => (WORLD_MAP.byId[t.id]?.adjacentSeaZones.length ?? 0) > 0);
    const totalShips = getNationTotalShips(state, nation.id);
    const isMaritime = nation.traits.includes('maritime_hegemony');
    const maxDesiredShips = Math.min(14, coastalOwned.length + (isMaritime ? 5 : 2));
    const seaZonesState = state.seaZones ?? {};

    if (coastalOwned.length > 0 && totalShips < maxDesiredShips && treasury >= 180 && manpower >= 10 && Math.random() < 0.3) {
      const openPorts = coastalOwned.filter((p) => {
        const szId = WORLD_MAP.byId[p.id]?.adjacentSeaZones[0];
        if (!szId) return false;
        const occ = seaZonesState[szId];
        return !occ || occ.ownerId === nation.id;
      });
      if (openPorts.length > 0) {
        const port = openPorts[Math.floor(Math.random() * openPorts.length)];
        const szId = WORLD_MAP.byId[port.id]?.adjacentSeaZones[0];
        if (szId) {
          const count = treasury >= 260 && totalShips + 2 <= maxDesiredShips ? 2 : 1;
          const cost = getShipBuildCost(nation, count);
          if (treasury >= cost.gold && manpower >= cost.manpower) {
            treasury -= cost.gold;
            manpower -= cost.manpower;
            shipBuilds.push({ territoryId: port.id, seaZoneId: szId, count, costGold: cost.gold, costManpower: cost.manpower });
          }
        }
      }
    }

    for (const [szId, myFleet] of Object.entries(seaZonesState)) {
      if (!myFleet || myFleet.ownerId !== nation.id || myFleet.ships <= 0) continue;
      const szStatic = WORLD_MAP.seaZoneById[szId];
      if (!szStatic) continue;

      if (myFleet.embarkedTroops >= 4 && !isDefensiveVassal) {
        const enemyCoast = szStatic.coastalProvinces.find((pid) => {
          const own = state.territories[pid]?.ownerId;
          return Boolean(own && nation.atWarWith.includes(own));
        });
        if (enemyCoast) {
          navalOrders.push({
            id: `ai-dis-${nation.id}-${szId}-${enemyCoast}`,
            nationId: nation.id,
            kind: 'disembark',
            fromId: szId,
            toId: enemyCoast,
            ships: 0,
            troops: myFleet.embarkedTroops,
          });
          continue;
        }
        const unclaimedCoast = szStatic.coastalProvinces.find(
          (pid) => state.territories[pid]?.ownerId === null
        );
        if (unclaimedCoast && Math.random() < 0.55) {
          navalOrders.push({
            id: `ai-col-dis-${nation.id}-${szId}-${unclaimedCoast}`,
            nationId: nation.id,
            kind: 'disembark',
            fromId: szId,
            toId: unclaimedCoast,
            ships: 0,
            troops: myFleet.embarkedTroops,
          });
          continue;
        }
        const szNeighbors = getSeaZoneNeighbors(szId);
        const goodNext = szNeighbors.find((nsz) => {
          const occ = seaZonesState[nsz];
          if (occ && occ.ownerId !== nation.id && !nation.atWarWith.includes(occ.ownerId)) return false;
          if (occ && occ.ownerId !== nation.id && occ.ships > myFleet.ships * 1.15) return false;
          return (WORLD_MAP.seaZoneById[nsz]?.coastalProvinces ?? []).some((pid) => {
            const own = state.territories[pid]?.ownerId;
            return (own && nation.atWarWith.includes(own)) || own === null;
          });
        });
        if (goodNext && Math.random() < 0.5) {
          navalOrders.push({
            id: `ai-sail-${nation.id}-${szId}-${goodNext}`,
            nationId: nation.id,
            kind: 'sail',
            fromId: szId,
            toId: goodNext,
            ships: myFleet.ships,
            troops: myFleet.embarkedTroops,
          });
        }
      } else if (!isDefensiveVassal && nation.atWarWith.length > 0) {
        const freeCap = myFleet.ships * 10 - myFleet.embarkedTroops;
        const portWithTroops = freeCap >= 5
          ? szStatic.coastalProvinces.find((pid) => {
              const t = state.territories[pid];
              return t && t.ownerId === nation.id && t.troops >= 14;
            })
          : undefined;
        if (portWithTroops && Math.random() < 0.45) {
          const t = state.territories[portWithTroops];
          const emb = Math.min(freeCap, Math.floor(t.troops * 0.5));
          if (emb >= 5) {
            navalOrders.push({
              id: `ai-emb-${nation.id}-${portWithTroops}-${szId}`,
              nationId: nation.id,
              kind: 'embark',
              fromId: portWithTroops,
              toId: szId,
              ships: 0,
              troops: emb,
            });
            continue;
          }
        }
        const enemySea = getSeaZoneNeighbors(szId).find((nsz) => {
          const occ = seaZonesState[nsz];
          return Boolean(occ && nation.atWarWith.includes(occ.ownerId) && myFleet.ships >= occ.ships * 0.85);
        });
        if (enemySea && Math.random() < 0.45) {
          navalOrders.push({
            id: `ai-hunt-${nation.id}-${szId}-${enemySea}`,
            nationId: nation.id,
            kind: 'sail',
            fromId: szId,
            toId: enemySea,
            ships: myFleet.ships,
            troops: myFleet.embarkedTroops,
          });
        } else {
          const emptySea = getSeaZoneNeighbors(szId).find((nsz) => !seaZonesState[nsz]);
          if (emptySea && Math.random() < 0.25) {
            navalOrders.push({
              id: `ai-patrol-${nation.id}-${szId}-${emptySea}`,
              nationId: nation.id,
              kind: 'sail',
              fromId: szId,
              toId: emptySea,
              ships: myFleet.ships,
              troops: myFleet.embarkedTroops,
            });
          }
        }
      }
    }
  }

  return {
    orders,
    navalOrders,
    airOrders,
    shipBuilds,
    airbaseBuilds,
    aircraftBuilds,
    recruits,
    builds,
    branchUpgrades,
    suppressUnrest,
    techUpgrade: false,
    declareWars,
    makePeaces,
    revokeAccess,
    diplomaticProposals,
  };
}
