import type {
  GameState,
  Nation,
  NavalStack,
  RegionExchangeProposal,
  TechBranchId,
  TechBranches,
  TerrainType,
  TerritoryState,
} from '../types/game';
import { GOVERNMENTS } from '../data/governments';
import { MAP_WIDTH, WORLD_MAP, getAllNeighbors } from '../data/worldMap';

export interface TerrainDef {
  id: TerrainType;
  label: string;
  color: string;
  defenseMod: number;
  attackMod: number;
  bonusText: string;
}

export const TERRAIN_DEFS: Record<TerrainType, TerrainDef> = {
  plains: {
    id: 'plains',
    label: 'Plains',
    color: '#65a30d',
    defenseMod: 0,
    attackMod: 0.1,
    bonusText: '+10% Attack',
  },
  coastal: {
    id: 'coastal',
    label: 'Coastal',
    color: '#0284c7',
    defenseMod: 0.05,
    attackMod: 0,
    bonusText: '+5% Def',
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    color: '#15803d',
    defenseMod: 0.12,
    attackMod: 0,
    bonusText: '+12% Def',
  },
  desert: {
    id: 'desert',
    label: 'Desert',
    color: '#d97706',
    defenseMod: 0.1,
    attackMod: -0.05,
    bonusText: '+10% Def',
  },
  tundra: {
    id: 'tundra',
    label: 'Tundra & Arctic',
    color: '#64748b',
    defenseMod: 0.15,
    attackMod: -0.05,
    bonusText: '+15% Def',
  },
  urban: {
    id: 'urban',
    label: 'Urban Hub',
    color: '#9333ea',
    defenseMod: 0.15,
    attackMod: 0.05,
    bonusText: '+15% Def · High Econ',
  },
  mountains: {
    id: 'mountains',
    label: 'Mountains',
    color: '#78716c',
    defenseMod: 0.25,
    attackMod: -0.08,
    bonusText: '+25% Def',
  },
};

export function formatGameDate(startYear: number, turn: number, monthsPerTurn: number): string {
  const totalMonths = (turn - 1) * monthsPerTurn;
  const year = startYear + Math.floor(totalMonths / 12);
  const monthIdx = totalMonths % 12;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[monthIdx]} ${year}`;
}

export function buildOwnershipIndex(state: GameState): Map<string, TerritoryState[]> {
  const map = new Map<string, TerritoryState[]>();
  for (const t of Object.values(state.territories)) {
    if (!t.ownerId) continue;
    let list = map.get(t.ownerId);
    if (!list) {
      list = [];
      map.set(t.ownerId, list);
    }
    list.push(t);
  }
  return map;
}

export function countUnclaimedTerritories(state: GameState): number {
  let count = 0;
  for (const t of Object.values(state.territories)) {
    if (!t.ownerId) count++;
  }
  return count;
}

export function getNationTerritories(state: GameState, nationId: string): TerritoryState[] {
  return Object.values(state.territories).filter((t) => t.ownerId === nationId);
}

export function getVassalsOf(state: GameState, overlordId: string): Nation[] {
  return Object.values(state.nations).filter((n) => !n.isEliminated && n.overlordId === overlordId);
}

export function getTotalControlledTerritories(state: GameState, nationId: string): number {
  const index = buildOwnershipIndex(state);
  let total = index.get(nationId)?.length ?? 0;
  for (const v of getVassalsOf(state, nationId)) {
    total += index.get(v.id)?.length ?? 0;
  }
  return total;
}

export function getNationTotalTroops(state: GameState, nationId: string): number {
  let sum = 0;
  for (const t of Object.values(state.territories)) {
    if (t.ownerId === nationId) sum += t.troops;
    const stationed = t.stationedArmies?.[nationId];
    if (stationed) sum += stationed;
  }
  return sum;
}

export function getFleetInSeaZone(state: GameState, seaZoneId: string, nationId: string): NavalStack {
  const stack = (state.seaZones ?? {})[seaZoneId];
  if (!stack || stack.ownerId !== nationId) return { ships: 0, embarkedTroops: 0 };
  return { ships: stack.ships, embarkedTroops: stack.embarkedTroops };
}

export function getNationTotalShips(state: GameState, nationId: string): number {
  let sum = 0;
  for (const zone of Object.values(state.seaZones ?? {})) {
    if (zone && zone.ownerId === nationId) sum += zone.ships;
  }
  return sum;
}

export function getNationEmbarkedTroops(state: GameState, nationId: string): number {
  let sum = 0;
  for (const zone of Object.values(state.seaZones ?? {})) {
    if (zone && zone.ownerId === nationId) sum += zone.embarkedTroops;
  }
  return sum;
}

export function hasMilitaryAccess(state: GameState, nationA: string, nationB: string): boolean {
  if (nationA === nationB) return true;
  const a = state.nations[nationA];
  const b = state.nations[nationB];
  if (!a || !b || a.isEliminated || b.isEliminated) return false;
  if (a.overlordId === nationB || b.overlordId === nationA) return true;
  return (a.militaryAccess ?? []).includes(nationB) && (b.militaryAccess ?? []).includes(nationA);
}

export function getShipBuildCost(nation: Nation, count: number): { gold: number; manpower: number } {
  const goldPerShip = nation.traits.includes('maritime_hegemony') ? 28 : 35;
  return {
    gold: Math.ceil(count * goldPerShip),
    manpower: count * 2,
  };
}

export const AIRBASE_CAPACITY_PER_LEVEL = 6;

export function getAirbaseCapacity(t: TerritoryState): number {
  return (t.airbaseLevel ?? 0) * AIRBASE_CAPACITY_PER_LEVEL;
}

export function getTechBranches(nation: Nation): TechBranches {
  if (nation.techBranches) {
    return {
      land: Math.min(5, Math.max(1, nation.techBranches.land)),
      naval: Math.min(5, Math.max(1, nation.techBranches.naval)),
      air: Math.min(5, Math.max(1, nation.techBranches.air)),
      industry: Math.min(5, Math.max(1, nation.techBranches.industry)),
    };
  }
  const fb = Math.min(5, Math.max(1, Math.ceil((nation.techLevel ?? 1) * 0.65)));
  return { land: fb, naval: fb, air: fb, industry: fb };
}

export function getBranchUpgradeCost(nation: Nation, branch: TechBranchId): number {
  const branches = getTechBranches(nation);
  const lv = branches[branch];
  const gov = GOVERNMENTS[nation.government];
  let mod = gov.techCostMod;
  if (nation.traits.includes('industrial_engine')) mod -= 0.18;
  mod -= (branches.industry - 1) * 0.04;
  return Math.round(110 * Math.pow(1.48, lv - 1) * Math.max(0.55, mod));
}

export function getShipTransportCapacity(nation: Nation): number {
  return getTechBranches(nation).naval >= 3 ? 14 : 10;
}

export function getAirRange(nation: Nation): number {
  const airLv = getTechBranches(nation).air;
  return 140 + (airLv - 1) * 42 + Math.max(0, nation.techLevel - 1) * 10;
}

export function getArmorCost(nation: Nation, count: number): { gold: number; manpower: number } {
  const per = nation.traits.includes('industrial_engine') ? 28 : 34;
  return { gold: Math.ceil(count * per), manpower: count * 2 };
}

export function getMarineCost(nation: Nation, count: number): { gold: number; manpower: number } {
  const per = nation.traits.includes('maritime_hegemony') ? 22 : 28;
  return { gold: Math.ceil(count * per), manpower: count * 2 };
}

export function getNukeCost(nation: Nation): number {
  return nation.traits.includes('industrial_engine') ? 380 : 450;
}

export function canBuildNukes(state: GameState, nation: Nation): boolean {
  const branches = getTechBranches(nation);
  return state.startYear >= 1936 || (branches.air >= 5 && branches.industry >= 4);
}

export function getCanonicalWarKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

export function getWarScore(state: GameState, nationA: string, nationB: string): number {
  const key = getCanonicalWarKey(nationA, nationB);
  const raw = state.warScores?.[key] ?? 0;
  const stored = nationA < nationB ? raw : -raw;

  const tA = Math.max(1, getNationTotalTroops(state, nationA));
  const tB = Math.max(1, getNationTotalTroops(state, nationB));
  const pA = getNationTerritories(state, nationA).length;
  const pB = getNationTerritories(state, nationB).length;
  const liveBalance = Math.max(-35, Math.min(35, Math.round((tA / tB - 1) * 16 + (pA - pB) * 1.5)));
  return Math.max(-100, Math.min(100, Math.round(stored + liveBalance)));
}

export function getProvinceWarScoreCost(state: GameState, territoryId: string): number {
  const t = state.territories[territoryId];
  if (!t) return 10;
  return Math.min(28, Math.max(6, Math.round(t.economy * 1.1 + t.fortLevel * 2 + (t.airbaseLevel ?? 0) * 3 + 4)));
}

export function getPeaceConferenceBudget(
  state: GameState,
  proposerId: string,
  targetId: string
): { warScore: number; budget: number; canWhitePeace: boolean } {
  const warScore = getWarScore(state, proposerId, targetId);
  const proposer = state.nations[proposerId];
  const diploBonus = proposer?.traits.includes('diplomatic_corps') ? 12 : 0;
  const budget = Math.max(0, warScore + diploBonus);
  return {
    warScore,
    budget,
    canWhitePeace: warScore >= -12 || Boolean(proposer?.traits.includes('diplomatic_corps')),
  };
}

export function getUltimatumAcceptance(
  state: GameState,
  actorId: string,
  targetId: string,
  kind: 'ceding' | 'vassal',
  territoryIds: string[] = []
): { score: number; accepted: boolean; reason: string } {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.isEliminated || target.isEliminated || actorId === targetId) {
    return { score: -100, accepted: false, reason: 'Invalid target nation.' };
  }
  if (actor.atWarWith.includes(targetId)) {
    return { score: -100, accepted: false, reason: 'Already at war — use Peace Conference.' };
  }
  const ourTroops = Math.max(1, getNationTotalTroops(state, actorId));
  const theirTroops = Math.max(1, getNationTotalTroops(state, targetId));
  const ratio = ourTroops / theirTroops;
  const rel = target.relations[actorId] ?? 0;

  let score = Math.min(60, Math.round((ratio - 1) * 20)) + Math.round(rel * 0.25);
  if (actor.traits.includes('diplomatic_corps')) score += 14;
  if ((actor.nukes ?? 0) > 0 && (target.nukes ?? 0) === 0) score += 28;
  if (target.aiPersonality === 'defensive') score += 8;
  if (target.aiPersonality === 'expansionist') score -= 12;

  if (kind === 'ceding') {
    const demandCost = territoryIds.reduce((acc, tid) => acc + getProvinceWarScoreCost(state, tid), 0);
    score -= Math.round(demandCost * 0.8);
    const accepted = score >= 35;
    return {
      score,
      accepted,
      reason: accepted
        ? `${target.name} bows to pressure and agrees to cede the demanded territory.`
        : `${target.name} will likely refuse — refusing triggers immediate war!`,
    };
  }

  const targetTerrs = getNationTerritories(state, targetId).length;
  score -= 22 + Math.max(0, (targetTerrs - 3) * 4);
  const accepted = score >= 45;
  return {
    score,
    accepted,
    reason: accepted
      ? `${target.name} submits to your ultimatum and becomes a vassal.`
      : `${target.name} rejects subjugation — refusing triggers immediate war!`,
  };
}

export function isInAirRange(fromId: string, toId: string, nation: Nation): boolean {
  if (fromId === toId) return false;
  const a = WORLD_MAP.byId[fromId]?.centroid;
  const b = WORLD_MAP.byId[toId]?.centroid;
  if (!a || !b) return false;
  const dx = Math.min(Math.abs(a[0] - b[0]), MAP_WIDTH - Math.abs(a[0] - b[0]));
  const dy = a[1] - b[1];
  return Math.hypot(dx, dy) <= getAirRange(nation);
}

export function getNationTotalAircraft(state: GameState, nationId: string): number {
  let sum = 0;
  for (const t of Object.values(state.territories)) {
    if (t.ownerId === nationId && t.aircraft) sum += t.aircraft;
  }
  return sum;
}

export function getAircraftBuildCost(nation: Nation, count: number): { gold: number; manpower: number } {
  const goldPer = nation.traits.includes('industrial_engine') ? 36 : 45;
  return {
    gold: Math.ceil(count * goldPer),
    manpower: count * 3,
  };
}

export function getAirbaseBuildCost(nation: Nation, currentLevel: number): number {
  const disc = nation.traits.includes('golden_treasury') ? 0.85 : 1.0;
  return Math.round((95 + currentLevel * 55) * disc);
}

export function getTechUpgradeCost(nation: Nation): number {
  const gov = GOVERNMENTS[nation.government];
  let mod = gov.techCostMod;
  if (nation.traits.includes('industrial_engine')) mod -= 0.2;
  return Math.round(140 * Math.pow(1.45, nation.techLevel - 1) * Math.max(0.55, mod));
}

export function getRecruitCost(nation: Nation, count: number): { gold: number; manpower: number } {
  const goldPerTroop = nation.traits.includes('blitz_logistics') ? 1.6 : 2.0;
  return {
    gold: Math.ceil(count * goldPerTroop),
    manpower: count,
  };
}

export interface NationEconomyBreakdown {
  taxIncome: number;
  tradeIncome: number;
  vassalTributeIn: number;
  vassalTributeOut: number;
  reparationsIn: number;
  reparationsOut: number;
  armyUpkeep: number;
  netIncome: number;
  manpowerGain: number;
  territoryCount: number;
  totalTroops: number;
}

export function getNationEconomy(
  state: GameState,
  nationId: string,
  ownershipIndex?: Map<string, TerritoryState[]>
): NationEconomyBreakdown {
  const nation = state.nations[nationId];
  if (!nation || nation.isEliminated) {
    return {
      taxIncome: 0,
      tradeIncome: 0,
      vassalTributeIn: 0,
      vassalTributeOut: 0,
      reparationsIn: 0,
      reparationsOut: 0,
      armyUpkeep: 0,
      netIncome: 0,
      manpowerGain: 0,
      territoryCount: 0,
      totalTroops: 0,
    };
  }

  const gov = GOVERNMENTS[nation.government];
  const owned = ownershipIndex ? ownershipIndex.get(nationId) ?? [] : getNationTerritories(state, nationId);

  let baseTax = 0;
  let baseManpower = 0;
  let totalTroops = 0;
  let totalArmor = 0;
  let totalMarines = 0;

  for (const t of owned) {
    const stat = WORLD_MAP.byId[t.id];
    baseTax += t.economy * 2.6;
    baseManpower += (stat?.baseManpower ?? 3) * 1.4 + t.barracks * 7;
    totalTroops += t.troops;
    totalArmor += t.armor ?? 0;
    totalMarines += t.marines ?? 0;
  }
  for (const t of Object.values(state.territories)) {
    const stationed = t.stationedArmies?.[nationId];
    if (stationed) totalTroops += stationed;
  }

  const branches = getTechBranches(nation);
  let incomeMult =
    1 + gov.incomeMod + (nation.techLevel - 1) * 0.08 + (branches.industry - 1) * 0.08 + (nation.stability - 70) * 0.002;
  if (nation.traits.includes('golden_treasury')) incomeMult += 0.2;
  if (nation.traits.includes('maritime_hegemony')) incomeMult += 0.12;
  if (nation.traits.includes('industrial_engine')) incomeMult += 0.12;

  const taxIncome = Math.round(baseTax * Math.max(0.4, incomeMult));
  const tradeIncome = nation.tradePacts.filter((id) => state.nations[id] && !state.nations[id].isEliminated).length * 14;

  let vassalTributeIn = 0;
  const vassals = getVassalsOf(state, nationId);
  for (const v of vassals) {
    const vOwned = ownershipIndex ? ownershipIndex.get(v.id) ?? [] : getNationTerritories(state, v.id);
    const vBase = vOwned.reduce((acc, t) => acc + t.economy * 2.6, 0);
    const puppetBonus = nation.traits.includes('master_of_puppets') ? 0.25 : 0;
    const effectiveRate = Math.min(0.65, v.tributeRate + gov.vassalTributeBonus + puppetBonus);
    vassalTributeIn += Math.round(vBase * effectiveRate);
  }

  let vassalTributeOut = 0;
  if (nation.overlordId && state.nations[nation.overlordId] && !state.nations[nation.overlordId].isEliminated) {
    vassalTributeOut = Math.round(baseTax * nation.tributeRate);
  }

  let reparationsOut = 0;
  for (const rep of nation.reparations ?? []) {
    if (rep.untilTurn >= state.turn && state.nations[rep.toNationId] && !state.nations[rep.toNationId].isEliminated) {
      reparationsOut += Math.round(taxIncome * rep.rate);
    }
  }
  let reparationsIn = 0;
  for (const other of Object.values(state.nations)) {
    if (other.isEliminated || other.id === nationId) continue;
    for (const rep of other.reparations ?? []) {
      if (rep.toNationId === nationId && rep.untilTurn >= state.turn) {
        const oOwned = ownershipIndex ? ownershipIndex.get(other.id) ?? [] : getNationTerritories(state, other.id);
        const oTax = oOwned.reduce((acc, t) => acc + t.economy * 2.6, 0);
        reparationsIn += Math.round(oTax * rep.rate);
      }
    }
  }

  const upkeepRate = nation.traits.includes('iron_discipline') ? 0.18 : 0.22;
  const totalShips = getNationTotalShips(state, nationId);
  const totalAircraft = getNationTotalAircraft(state, nationId);
  const armyUpkeep = Math.round(
    totalTroops * upkeepRate + totalShips * 1.5 + totalAircraft * 2.0 + totalArmor * 0.4 + totalMarines * 0.3
  );

  let mpMult = 1 + gov.manpowerMod;
  if (nation.traits.includes('blitz_logistics')) mpMult += 0.2;
  if (branches.industry >= 4) mpMult += 0.2;
  const manpowerGain = Math.max(10, Math.round(baseManpower * Math.max(0.5, mpMult)));

  const netIncome =
    taxIncome + tradeIncome + vassalTributeIn + reparationsIn - vassalTributeOut - reparationsOut - armyUpkeep;

  return {
    taxIncome,
    tradeIncome,
    vassalTributeIn,
    vassalTributeOut,
    reparationsIn,
    reparationsOut,
    armyUpkeep,
    netIncome,
    manpowerGain,
    territoryCount: owned.length,
    totalTroops,
  };
}

export function getBordersBetween(state: GameState, nationA: string, nationB: string): boolean {
  const ownedA = getNationTerritories(state, nationA);
  for (const t of ownedA) {
    for (const nid of getAllNeighbors(t.id)) {
      if (state.territories[nid]?.ownerId === nationB) return true;
    }
  }
  return false;
}

export function getVassalizationAcceptance(state: GameState, overlordId: string, targetId: string): {
  score: number;
  accepted: boolean;
  reason: string;
} {
  const overlord = state.nations[overlordId];
  const target = state.nations[targetId];
  if (!overlord || !target || target.isEliminated || target.overlordId) {
    return { score: 0, accepted: false, reason: 'Target is already a subject or invalid' };
  }

  const ourTroops = Math.max(1, getNationTotalTroops(state, overlordId));
  const theirTroops = Math.max(1, getNationTotalTroops(state, targetId));
  const ratio = ourTroops / theirTroops;
  const rel = target.relations[overlordId] ?? 0;
  const adjacent = getBordersBetween(state, overlordId, targetId);

  let score = 0;
  score += Math.min(48, Math.round((ratio - 1) * 14));
  score += Math.round(rel * 0.35);
  if (adjacent) score += 18;
  if (overlord.traits.includes('diplomatic_corps')) score += 15;
  if (overlord.traits.includes('master_of_puppets')) score += 12;
  if (target.atWarWith.includes(overlordId)) score -= 25;

  const targetCount = getNationTerritories(state, targetId).length;
  score -= Math.max(0, (targetCount - 3) * 5);

  const accepted = score >= 50;
  const reason = accepted
    ? 'They bow to your overwhelming influence.'
    : ratio < 2.2
      ? 'Need greater military superiority or stronger relations.'
      : 'Target resists subjugation (improve relations or weaken them first).';

  return { score, accepted, reason };
}

export function getMilitaryAccessAcceptance(state: GameState, actorId: string, targetId: string): {
  score: number;
  accepted: boolean;
  reason: string;
} {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.isEliminated || target.isEliminated || actorId === targetId) {
    return { score: 0, accepted: false, reason: 'Invalid nations.' };
  }
  if (actor.atWarWith.includes(targetId)) {
    return { score: -100, accepted: false, reason: 'Cannot sign an Army Pass Pact while at war.' };
  }
  if (hasMilitaryAccess(state, actorId, targetId)) {
    return { score: 100, accepted: true, reason: 'Army Pass Pact is already active.' };
  }
  const rel = target.relations[actorId] ?? 0;
  let score = rel + 10;
  if (actor.allies.includes(targetId)) score += 60;
  if (actor.tradePacts.includes(targetId)) score += 18;
  if (actor.traits.includes('diplomatic_corps')) score += 15;
  if (target.aiPersonality === 'mercantile') score += 10;
  if (target.aiPersonality === 'defensive') score -= 12;
  const accepted = score >= 15;
  const reason = accepted
    ? `${target.name} grants mutual military access!`
    : 'Relations too low (need Alliance, Trade Pact, or higher relations).';
  return { score: Math.round(score), accepted, reason };
}

export function getBecomeVassalAcceptance(state: GameState, actorId: string, targetId: string): {
  score: number;
  accepted: boolean;
  reason: string;
} {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actor.isEliminated || target.isEliminated || actorId === targetId) {
    return { score: 0, accepted: false, reason: 'Invalid nation.' };
  }
  if (actor.overlordId) {
    return { score: -100, accepted: false, reason: 'You are already a vassal.' };
  }
  if (target.overlordId) {
    return { score: -100, accepted: false, reason: 'Target is itself a vassal state.' };
  }
  const ourTerr = getNationTerritories(state, actorId).length;
  const theirTerr = getNationTerritories(state, targetId).length;
  const ourTroops = Math.max(1, getNationTotalTroops(state, actorId));
  const theirTroops = Math.max(1, getNationTotalTroops(state, targetId));
  const rel = target.relations[actorId] ?? 0;
  const adjacent = getBordersBetween(state, actorId, targetId);

  let score = 25;
  score += Math.round(rel * 0.4);
  if (adjacent) score += 20;
  if (actor.allies.includes(targetId)) score += 15;
  if (theirTroops > ourTroops) score += Math.min(35, Math.round((theirTroops / ourTroops - 1) * 18));
  if (theirTerr > ourTerr) score += Math.min(20, (theirTerr - ourTerr) * 2);
  if (target.traits.includes('master_of_puppets')) score += 20;
  if (actor.atWarWith.includes(targetId)) score += 10;
  if (target.aiPersonality === 'expansionist') score += 15;
  if (target.aiPersonality === 'defensive') score -= 12;

  const accepted = score >= 40;
  const reason = accepted
    ? `${target.name} agrees to accept you as their vassal state.`
    : `${target.name} declines to become your overlord (improve relations or seek a stronger realm).`;
  return { score, accepted, reason };
}

export function getProvinceExchangeValue(
  state: GameState,
  territoryId: string,
  perspectiveNationId: string
): number {
  const t = state.territories[territoryId];
  if (!t) return 0;
  let val =
    t.economy * 16 +
    t.barracks * 28 +
    t.fortLevel * 22 +
    (t.airbaseLevel ?? 0) * 35 +
    30;
  const bordersSelf = getAllNeighbors(territoryId).some(
    (nid) => state.territories[nid]?.ownerId === perspectiveNationId
  );
  if (bordersSelf) {
    val += 25;
  } else if (t.ownerId === perspectiveNationId) {
    // Isolated enclave is easier to trade away
    val -= 20;
  }
  return Math.max(15, val);
}

export function getRegionExchangeAcceptance(
  state: GameState,
  proposerId: string,
  targetId: string,
  proposal: RegionExchangeProposal
): { score: number; accepted: boolean; reason: string; giveValue: number; receiveValue: number } {
  const proposer = state.nations[proposerId];
  const target = state.nations[targetId];
  if (!proposer || !target || proposer.isEliminated || target.isEliminated || proposerId === targetId) {
    return { score: -999, accepted: false, reason: 'Invalid nations.', giveValue: 0, receiveValue: 0 };
  }
  if (proposer.atWarWith.includes(targetId)) {
    return { score: -999, accepted: false, reason: 'Cannot exchange regions while at war.', giveValue: 0, receiveValue: 0 };
  }
  const giveIds = Array.from(new Set(proposal.giveTerritoryIds));
  const recvIds = Array.from(new Set(proposal.receiveTerritoryIds));
  const giveGold = Math.max(0, Math.round(proposal.giveGold));
  const recvGold = Math.max(0, Math.round(proposal.receiveGold));

  if (giveIds.length === 0 && recvIds.length === 0 && giveGold === 0 && recvGold === 0) {
    return { score: 0, accepted: false, reason: 'Select provinces or gold to exchange.', giveValue: 0, receiveValue: 0 };
  }
  if (giveGold > proposer.treasury) {
    return { score: -999, accepted: false, reason: 'Insufficient gold to offer.', giveValue: 0, receiveValue: 0 };
  }
  if (recvGold > target.treasury) {
    return { score: -999, accepted: false, reason: `${target.name} cannot afford that much gold.`, giveValue: 0, receiveValue: 0 };
  }
  for (const tid of giveIds) {
    if (state.territories[tid]?.ownerId !== proposerId) {
      return { score: -999, accepted: false, reason: 'You do not own all offered provinces.', giveValue: 0, receiveValue: 0 };
    }
    if (tid === proposer.capitalId) {
      return { score: -999, accepted: false, reason: 'Cannot trade away your capital.', giveValue: 0, receiveValue: 0 };
    }
  }
  for (const tid of recvIds) {
    if (state.territories[tid]?.ownerId !== targetId) {
      return { score: -999, accepted: false, reason: 'Target does not own all requested provinces.', giveValue: 0, receiveValue: 0 };
    }
    if (tid === target.capitalId) {
      return { score: -999, accepted: false, reason: `Cannot demand ${target.name}'s capital.`, giveValue: 0, receiveValue: 0 };
    }
  }

  let giveValue = giveGold;
  for (const tid of giveIds) giveValue += getProvinceExchangeValue(state, tid, targetId);
  let receiveValue = recvGold;
  for (const tid of recvIds) receiveValue += getProvinceExchangeValue(state, tid, targetId);

  const rel = target.relations[proposerId] ?? 0;
  let bonus = Math.round(rel * 0.4);
  if (target.overlordId === proposerId) bonus += 65;
  if (proposer.allies.includes(targetId)) bonus += 20;
  if (proposer.traits.includes('diplomatic_corps')) bonus += 18;

  const score = Math.round(giveValue - receiveValue + bonus);
  const accepted = score >= 0 && (giveValue > 0 || receiveValue > 0);
  const reason = accepted
    ? `${target.name} accepts this fair territorial exchange.`
    : `${target.name} wants more value (offer more gold or higher-value provinces).`;
  return { score, accepted, reason, giveValue, receiveValue };
}

export function getPeaceTermsAcceptance(
  state: GameState,
  proposerId: string,
  targetId: string,
  mode: 'white_peace' | 'reparations' | 'force_vassal'
): { score: number; accepted: boolean; summary: string } {
  const pTroops = Math.max(1, getNationTotalTroops(state, proposerId));
  const tTroops = Math.max(1, getNationTotalTroops(state, targetId));
  const pTerr = getNationTerritories(state, proposerId).length;
  const tTerr = getNationTerritories(state, targetId).length;
  const proposer = state.nations[proposerId];

  let base = (pTroops / tTroops - 1) * 20 + (pTerr > tTerr ? 12 : -8);
  if (proposer?.traits.includes('diplomatic_corps')) base += 18;

  if (mode === 'white_peace') {
    const score = Math.round(base + 38);
    return {
      score,
      accepted: score >= 35,
      summary: score >= 35 ? 'Favorable odds for mutual ceasefire.' : 'Enemy believes they still hold the advantage.',
    };
  }
  if (mode === 'reparations') {
    const score = Math.round(base + 15);
    return {
      score,
      accepted: score >= 45,
      summary: score >= 45 ? 'Enemy will pay war reparations for peace.' : 'Demands too steep; weaken them further.',
    };
  }
  const sizePenalty = Math.max(0, (tTerr - 5) * 6);
  const score = Math.round(base - 8 - sizePenalty);
  return {
    score,
    accepted: score >= 52,
    summary:
      score >= 52
        ? 'Crushed and outmatched—they will swear fealty as your vassal.'
        : 'Enemy refuses vassalage; crush more of their armies or shrink their territory.',
  };
}
