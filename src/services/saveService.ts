import type { FlagSpec, GameState, SeaZoneState } from '../types/game';
import { formatGameDate } from '../engine/selectors';

export const SAVE_SLOT_COUNT = 5;
export const LEGACY_SAVE_KEY = 'sovereign_campaign_save_v3';
const SLOT_DATA_PREFIX = 'sovereign_save_slot_data_v4_';
const SLOT_META_KEY = 'sovereign_save_slots_meta_v4';

export interface SaveSlotMeta {
  slot: number;
  name: string;
  scenarioTitle: string;
  nationName: string;
  nationFlag: FlagSpec;
  nationColor: string;
  turn: number;
  date: string;
  savedAt: string;
}

export function normalizeLoadedGameState(parsed: GameState): GameState {
  const nations: GameState['nations'] = {};
  for (const [nid, n] of Object.entries(parsed.nations ?? {})) {
    const fallbackBranch = Math.min(5, Math.max(1, Math.ceil((n.techLevel ?? 1) * 0.65)));
    nations[nid] = {
      ...n,
      militaryAccess: n.militaryAccess ?? [],
      techBranches: n.techBranches ?? {
        land: fallbackBranch,
        naval: fallbackBranch,
        air: fallbackBranch,
        industry: fallbackBranch,
      },
      warExhaustion: n.warExhaustion ?? 0,
      nukes: n.nukes ?? 0,
      rallyPointId: n.rallyPointId ?? null,
      reparations: n.reparations ?? [],
      formedIds: n.formedIds ?? [],
    };
  }

  const territories: GameState['territories'] = {};
  for (const [tid, t] of Object.entries(parsed.territories ?? {})) {
    territories[tid] = {
      ...t,
      unrest: t.unrest ?? 0,
      coreNationId: t.coreNationId !== undefined ? t.coreNationId : t.ownerId,
      armor: t.armor ?? 0,
      marines: t.marines ?? 0,
      autoMarchToRally: t.autoMarchToRally ?? false,
    };
  }

  // Auto-migrate legacy merged German province IDs -> 17 split German states
  const legacySplits: { oldId: string; newIds: [string, string]; removeOld: boolean }[] = [
    { oldId: 'DE_BW', newIds: ['DE_BAD', 'DE_WUR'], removeOld: true },
    { oldId: 'DE_NW', newIds: ['DE_RHI', 'DE_WPH'], removeOld: true },
    { oldId: 'DE_RP', newIds: ['DE_RHL', 'DE_PFA'], removeOld: true },
    { oldId: 'DE_NI', newIds: ['DE_OLD', 'DE_HAN'], removeOld: true },
    { oldId: 'DE_MV', newIds: ['DE_MV', 'DE_VP'], removeOld: false },
  ];
  const remapCap: Record<string, string> = {};
  for (const { oldId, newIds, removeOld } of legacySplits) {
    const oldT = territories[oldId];
    if (!oldT) continue;
    const missingAny = newIds.some((nid) => !territories[nid]);
    if (!missingAny) continue;
    const [aId, bId] = newIds;
    const halfTroopsA = Math.max(1, Math.ceil(oldT.troops / 2));
    const halfTroopsB = Math.max(1, Math.floor(oldT.troops / 2));
    territories[aId] = { ...oldT, id: aId, troops: oldT.ownerId ? halfTroopsA : 0 };
    territories[bId] = { ...oldT, id: bId, troops: oldT.ownerId ? halfTroopsB : 0 };
    if (removeOld) {
      delete territories[oldId];
      remapCap[oldId] = aId;
    }
  }
  if (Object.keys(remapCap).length > 0) {
    for (const n of Object.values(nations)) {
      if (n.capitalId && remapCap[n.capitalId]) n.capitalId = remapCap[n.capitalId];
      if (n.rallyPointId && remapCap[n.rallyPointId]) n.rallyPointId = remapCap[n.rallyPointId];
    }
  }

  const seaZones: Record<string, SeaZoneState | null> = {};
  for (const [szId, raw] of Object.entries((parsed.seaZones ?? {}) as Record<string, unknown>)) {
    if (!raw || typeof raw !== 'object') {
      seaZones[szId] = null;
    } else if ('ownerId' in raw && 'ships' in raw) {
      seaZones[szId] = raw as SeaZoneState;
    } else {
      let best: SeaZoneState | null = null;
      for (const [ownerId, stack] of Object.entries(
        raw as Record<string, { ships?: number; embarkedTroops?: number }>
      )) {
        if (stack && (stack.ships ?? 0) > (best?.ships ?? 0)) {
          best = { ownerId, ships: stack.ships ?? 0, embarkedTroops: stack.embarkedTroops ?? 0 };
        }
      }
      seaZones[szId] = best;
    }
  }

  return {
    ...parsed,
    territories,
    nations,
    seaZones,
    pendingNavalOrders: parsed.pendingNavalOrders ?? [],
    lastTurnNavalBattles: parsed.lastTurnNavalBattles ?? [],
    pendingAirOrders: parsed.pendingAirOrders ?? [],
    lastTurnAirBattles: parsed.lastTurnAirBattles ?? [],
    incomingOffers: parsed.incomingOffers ?? [],
    observerMode: parsed.observerMode ?? false,
    warScores: parsed.warScores ?? {},
    history: parsed.history ?? [],
    lastTurnNukes: parsed.lastTurnNukes ?? [],
  };
}

function readMetaMap(): Record<number, SaveSlotMeta> {
  try {
    const raw = localStorage.getItem(SLOT_META_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, SaveSlotMeta>;
  } catch {
    return {};
  }
}

function writeMetaMap(map: Record<number, SaveSlotMeta>): void {
  try {
    localStorage.setItem(SLOT_META_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function listSaveSlots(): (SaveSlotMeta | null)[] {
  const map = readMetaMap();
  const result: (SaveSlotMeta | null)[] = [];
  for (let s = 1; s <= SAVE_SLOT_COUNT; s++) {
    result.push(map[s] ?? null);
  }
  return result;
}

export function saveToSlot(slot: number, state: GameState, customName?: string): SaveSlotMeta {
  const player = state.nations[state.playerNationId];
  const date = formatGameDate(state.startYear, state.turn, state.monthsPerTurn);
  const meta: SaveSlotMeta = {
    slot,
    name: (customName ?? '').trim() || `${player?.name ?? 'Empire'} — ${date}`,
    scenarioTitle: state.scenarioTitle,
    nationName: player?.name ?? state.playerNationId,
    nationFlag: player?.flag ?? { kind: 'niemela', id: 'UN' },
    nationColor: player?.color ?? '#3b82f6',
    turn: state.turn,
    date,
    savedAt: new Date().toLocaleString(),
  };

  localStorage.setItem(`${SLOT_DATA_PREFIX}${slot}`, JSON.stringify(state));
  const map = readMetaMap();
  map[slot] = meta;
  writeMetaMap(map);
  return meta;
}

export function loadFromSlot(slot: number): GameState | null {
  try {
    const raw = localStorage.getItem(`${SLOT_DATA_PREFIX}${slot}`);
    if (!raw) return null;
    return normalizeLoadedGameState(JSON.parse(raw) as GameState);
  } catch {
    return null;
  }
}

export function deleteSlot(slot: number): void {
  try {
    localStorage.removeItem(`${SLOT_DATA_PREFIX}${slot}`);
  } catch {
    // ignore
  }
  const map = readMetaMap();
  delete map[slot];
  writeMetaMap(map);
}

export function loadLegacySave(): GameState | null {
  try {
    const raw = localStorage.getItem(LEGACY_SAVE_KEY);
    if (!raw) return null;
    return normalizeLoadedGameState(JSON.parse(raw) as GameState);
  } catch {
    return null;
  }
}

export function hasAnySave(): boolean {
  try {
    if (listSaveSlots().some(Boolean)) return true;
    return Boolean(localStorage.getItem(LEGACY_SAVE_KEY));
  } catch {
    return false;
  }
}
