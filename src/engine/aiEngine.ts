import type { GameState, PendingNavalOrder, PendingOrder } from '../types/game';
import { WORLD_MAP, getAllNeighbors, getSeaZoneNeighbors, isSeaCrossing } from '../data/worldMap';
import {
  buildOwnershipIndex,
  getNationTotalShips,
  getShipBuildCost,
  getTechUpgradeCost,
  hasMilitaryAccess,
} from './selectors';

export interface AiTurnDecision {
  orders: PendingOrder[];
  navalOrders: PendingNavalOrder[];
  shipBuilds: { territoryId: string; seaZoneId: string; count: number; costGold: number; costManpower: number }[];
  recruits: { territoryId: string; amount: number; costGold: number }[];
  builds: { territoryId: string; kind: 'economy' | 'barracks' | 'fort'; cost: number }[];
  techUpgrade: boolean;
  declareWars: { attackerId: string; targetId: string }[];
  makePeaces: { nationA: string; nationB: string }[];
}

export function computeAiDecisions(state: GameState): AiTurnDecision {
  const orders: PendingOrder[] = [];
  const navalOrders: PendingNavalOrder[] = [];
  const shipBuilds: AiTurnDecision['shipBuilds'] = [];
  const recruits: AiTurnDecision['recruits'] = [];
  const builds: AiTurnDecision['builds'] = [];
  const declareWars: AiTurnDecision['declareWars'] = [];
  const makePeaces: AiTurnDecision['makePeaces'] = [];

  const ownership = buildOwnershipIndex(state);
  const troopTotals = new Map<string, number>();
  for (const [nid, list] of ownership.entries()) {
    let s = 0;
    for (const t of list) s += t.troops;
    troopTotals.set(nid, s);
  }

  const nations = Object.values(state.nations);
  const aggressionBoost = state.difficulty === 'hard' ? 1.2 : state.difficulty === 'relaxed' ? 0.8 : 1.0;

  for (const nation of nations) {
    if (nation.isPlayer || nation.isEliminated) continue;

    const owned = ownership.get(nation.id) ?? [];
    if (owned.length === 0) continue;

    let treasury = nation.treasury;
    let manpower = nation.manpower;
    const isVassal = Boolean(nation.overlordId);

    const techCost = getTechUpgradeCost(nation);
    if (treasury >= techCost + 110 && nation.techLevel < 6 && Math.random() < 0.25) {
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

    if (nation.atWarWith.length > 0 && Math.random() < 0.14) {
      const enemyId = nation.atWarWith[0];
      const ourStr = troopTotals.get(nation.id) ?? 0;
      const theirStr = troopTotals.get(enemyId) ?? 0;
      if (ourStr < theirStr * 0.45 && !state.nations[enemyId]?.isPlayer) {
        makePeaces.push({ nationA: nation.id, nationB: enemyId });
      }
    }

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

    // Naval Ship Building & Maritime AI (single-occupant sea zones)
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
        // Sail toward an empty/friendly adjacent sea zone with enemy or unclaimed coasts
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
        // Seek weaker/comparable enemy fleets in neighboring sea zones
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
          // Otherwise expand into adjacent empty sea zone to claim waters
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
    shipBuilds,
    recruits,
    builds,
    techUpgrade: false,
    declareWars,
    makePeaces,
  };
}
