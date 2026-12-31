import type { GameState, Nation, TurnHistoryEntry } from '../types/game';
import { MAP_WIDTH, WORLD_MAP, getAllNeighbors, getSeaZoneNeighbors } from '../data/worldMap';

function getAirBranchLevel(nation: Nation): number {
  if (nation.techBranches?.air) return nation.techBranches.air;
  return Math.min(5, Math.max(1, Math.ceil((nation.techLevel ?? 1) * 0.65)));
}

function getEffectiveAirRange(nation: Nation): number {
  const airLv = getAirBranchLevel(nation);
  return 140 + (airLv - 1) * 42 + Math.max(0, (nation.techLevel ?? 1) - 1) * 10;
}

function canTransitThrough(state: GameState, nation: Nation, otherOwnerId: string | null): boolean {
  if (!otherOwnerId) return false;
  if (otherOwnerId === nation.id) return true;
  if (nation.overlordId === otherOwnerId) return true;
  if (nation.allies.includes(otherOwnerId)) return true;
  const other = state.nations[otherOwnerId];
  if (!other || other.isEliminated) return false;
  if (other.overlordId === nation.id) return true;
  return (
    (nation.militaryAccess ?? []).includes(otherOwnerId) &&
    (other.militaryAccess ?? []).includes(nation.id)
  );
}

function inAirRangeFast(fromId: string, toId: string, range: number): boolean {
  if (fromId === toId) return false;
  const a = WORLD_MAP.byId[fromId]?.centroid;
  const b = WORLD_MAP.byId[toId]?.centroid;
  if (!a || !b) return false;
  const dx = Math.min(Math.abs(a[0] - b[0]), MAP_WIDTH - Math.abs(a[0] - b[0]));
  const dy = a[1] - b[1];
  return Math.hypot(dx, dy) <= range;
}

export function computeSupplyMap(state: GameState): Record<string, boolean> {
  const supply: Record<string, boolean> = {};
  const ownedByNation = new Map<string, string[]>();

  for (const t of Object.values(state.territories)) {
    supply[t.id] = false;
    if (!t.ownerId) continue;
    let list = ownedByNation.get(t.ownerId);
    if (!list) {
      list = [];
      ownedByNation.set(t.ownerId, list);
    }
    list.push(t.id);
  }

  for (const nation of Object.values(state.nations)) {
    if (nation.isEliminated) continue;
    const owned = ownedByNation.get(nation.id);
    if (!owned || owned.length === 0) continue;

    const capitalId =
      nation.capitalId && state.territories[nation.capitalId]?.ownerId === nation.id
        ? nation.capitalId
        : owned[0];

    const visitedProv = new Set<string>([capitalId]);
    const visitedSea = new Set<string>();
    const queueProv: string[] = [capitalId];
    const queueSea: string[] = [];

    const airLv = getAirBranchLevel(nation);
    const airRange = airLv >= 3 ? getEffectiveAirRange(nation) : 0;
    const airBridgeSources: string[] = [];
    const unsuppliedAirbases =
      airLv >= 3
        ? owned.filter((tid) => (state.territories[tid]?.airbaseLevel ?? 0) >= 1)
        : [];

    const expand = () => {
      while (queueProv.length > 0 || queueSea.length > 0) {
        while (queueProv.length > 0) {
          const curId = queueProv.pop()!;
          const curT = state.territories[curId];
          const curStatic = WORLD_MAP.byId[curId];
          if (!curT || !curStatic) continue;

          if (curT.ownerId === nation.id) {
            supply[curId] = true;
            if (airLv >= 3 && (curT.airbaseLevel ?? 0) >= 1 && (curT.aircraft ?? 0) >= 1) {
              airBridgeSources.push(curId);
            }
          }

          // Land traversal (owned or friendly transit)
          for (const nid of curStatic.landNeighbors) {
            if (visitedProv.has(nid)) continue;
            const nOwner = state.territories[nid]?.ownerId ?? null;
            if (canTransitThrough(state, nation, nOwner)) {
              visitedProv.add(nid);
              queueProv.push(nid);
            }
          }

          // Maritime entry from coastal provinces into non-enemy sea zones
          for (const szId of curStatic.adjacentSeaZones) {
            if (visitedSea.has(szId)) continue;
            const occ = (state.seaZones ?? {})[szId];
            if (occ && nation.atWarWith.includes(occ.ownerId)) continue;
            visitedSea.add(szId);
            queueSea.push(szId);
          }
        }

        while (queueSea.length > 0) {
          const szId = queueSea.pop()!;
          const szStatic = WORLD_MAP.seaZoneById[szId];
          if (!szStatic) continue;

          for (const adjSz of getSeaZoneNeighbors(szId)) {
            if (visitedSea.has(adjSz)) continue;
            const occ = (state.seaZones ?? {})[adjSz];
            if (occ && nation.atWarWith.includes(occ.ownerId)) continue;
            visitedSea.add(adjSz);
            queueSea.push(adjSz);
          }

          for (const coastId of szStatic.coastalProvinces) {
            if (visitedProv.has(coastId)) continue;
            const cOwner = state.territories[coastId]?.ownerId ?? null;
            if (canTransitThrough(state, nation, cOwner)) {
              visitedProv.add(coastId);
              queueProv.push(coastId);
            }
          }
        }
      }
    };

    expand();

    // Airbridge supply (Air branch Lv 3+)
    if (airLv >= 3 && airBridgeSources.length > 0 && unsuppliedAirbases.length > 0) {
      let added = true;
      let checkedIdx = 0;
      while (added) {
        added = false;
        const limit = airBridgeSources.length;
        for (let i = checkedIdx; i < limit; i++) {
          const src = airBridgeSources[i];
          for (const dst of unsuppliedAirbases) {
            if (visitedProv.has(dst)) continue;
            if (inAirRangeFast(src, dst, airRange)) {
              visitedProv.add(dst);
              queueProv.push(dst);
              added = true;
            }
          }
        }
        checkedIdx = limit;
        if (added) expand();
      }
    }
  }

  return supply;
}

export function findNextStepToward(
  state: GameState,
  nationId: string,
  fromId: string,
  targetId: string
): string | null {
  if (fromId === targetId) return null;
  const nation = state.nations[nationId];
  if (!nation || nation.isEliminated) return null;
  if (!state.territories[fromId] || !state.territories[targetId]) return null;

  const visited = new Set<string>([fromId]);
  const parent = new Map<string, string>();
  const queue: string[] = [fromId];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    for (const nid of getAllNeighbors(cur)) {
      if (visited.has(nid)) continue;
      const nOwner = state.territories[nid]?.ownerId ?? null;
      const allowed =
        nOwner === nationId ||
        (nOwner !== null && canTransitThrough(state, nation, nOwner) &&
          (nation.overlordId === nOwner ||
            state.nations[nOwner]?.overlordId === nationId ||
            ((nation.militaryAccess ?? []).includes(nOwner) &&
              (state.nations[nOwner]?.militaryAccess ?? []).includes(nationId))));
      if (!allowed && nid !== targetId) continue;
      if (nid === targetId && nOwner !== nationId) continue;

      visited.add(nid);
      parent.set(nid, cur);
      if (nid === targetId) {
        let step = targetId;
        while (parent.get(step) && parent.get(step) !== fromId) {
          step = parent.get(step)!;
        }
        return step;
      }
      queue.push(nid);
    }
  }

  return null;
}

export function reconstructOwnersAtTurn(
  history: TurnHistoryEntry[],
  targetIndex: number,
  territoryCount: number
): (string | null)[] {
  const owners: (string | null)[] = new Array(territoryCount).fill(null);
  const maxIdx = Math.min(targetIndex, history.length - 1);
  for (let i = 0; i <= maxIdx; i++) {
    const entry = history[i];
    if (!entry) continue;
    for (const [idx, ownerId] of entry.changes) {
      if (idx >= 0 && idx < territoryCount) {
        owners[idx] = ownerId;
      }
    }
  }
  return owners;
}
