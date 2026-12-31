export type CustomFlagLayout =
  | 'horizontal-tricolor'
  | 'vertical-tricolor'
  | 'horizontal-bicolor'
  | 'vertical-bicolor'
  | 'nordic-cross'
  | 'centered-cross'
  | 'saltire'
  | 'diagonal'
  | 'quartered'
  | 'canton'
  | 'chevron'
  | 'rising-sun'
  | 'bordered'
  | 'solid';

export type CustomFlagEmblem =
  | 'none'
  | 'text'
  | 'star'
  | 'stars-arc'
  | 'eagle'
  | 'crown'
  | 'crescent'
  | 'sun'
  | 'shield'
  | 'swords'
  | 'laurel'
  | 'fleur'
  | 'anchor'
  | 'compass'
  | 'gear-hammer';

export interface CustomFlagConfig {
  layout: CustomFlagLayout;
  primaryColor: string;
  secondaryColor: string;
  tertiaryColor: string;
  emblem: CustomFlagEmblem;
  emblemColor: string;
  emblemScale?: number;
  emblemText?: string;
}

export type FlagSpec =
  | { kind: 'niemela'; id: string; name?: string; rev?: string }
  | { kind: 'custom'; config: CustomFlagConfig; name?: string }
  | { kind: 'url'; url: string; name?: string };

export type GovernmentId =
  | 'empire'
  | 'republic'
  | 'kingdom'
  | 'federation'
  | 'grand_duchy'
  | 'peoples_republic'
  | 'trade_league'
  | 'shogunate'
  | 'caliphate'
  | 'confederation';

export type TraitId =
  | 'iron_discipline'
  | 'master_of_puppets'
  | 'maritime_hegemony'
  | 'golden_treasury'
  | 'fortress_mentality'
  | 'blitz_logistics'
  | 'diplomatic_corps'
  | 'industrial_engine';

export type VassalStance = 'aggressive' | 'defensive' | 'supportive';
export type AiPersonality = 'expansionist' | 'balanced' | 'mercantile' | 'defensive';
export type DifficultyLevel = 'relaxed' | 'balanced' | 'hard';
export type MapMode = 'political' | 'diplomatic' | 'military' | 'economy' | 'terrain' | 'supply' | 'unrest';

export type TechBranchId = 'land' | 'naval' | 'air' | 'industry';
export type TechBranches = Record<TechBranchId, number>;

export interface ReparationAgreement {
  toNationId: string;
  rate: number;
  untilTurn: number;
}

export interface PeaceConferenceTerms {
  annexTerritoryIds: string[];
  liberateNationIds: string[];
  puppetTerritoryIds: string[];
  puppetName?: string;
  demandReparations: boolean;
  immediateGold: number;
  forceVassal: boolean;
}

export interface TurnHistoryEntry {
  turn: number;
  date: string;
  changes: [number, string | null][];
  stats: Record<string, { provinces: number; troops: number; economy: number }>;
}

export interface NukeStrikeEffect {
  id: string;
  toId: string;
  attackerId: string;
  turn: number;
}
export type TerrainType = 'plains' | 'mountains' | 'forest' | 'desert' | 'tundra' | 'urban' | 'coastal';

export interface MapDisplaySettings {
  preset: 'standard' | 'clean' | 'minimal' | 'tactical' | 'custom';
  provinceBorders: 'crisp' | 'subtle' | 'zoom-only';
  showEmpireNames: boolean;
  showProvinceNames: boolean;
  showSeaLanes: 'all' | 'selected' | 'none';
  showGrid: boolean;
  mapBadges: 'all' | 'capitals' | 'selected-only';
  oceanStyle: 'maritime' | 'midnight';
  showSeaZones?: boolean;
}

export interface SeaZoneStatic {
  id: string;
  name: string;
  lon: number;
  lat: number;
  centroid: [number, number];
  neighbors: string[];
  coastalProvinces: string[];
  pathD: string;
  path2d?: Path2D;
}

export interface NavalStack {
  ships: number;
  embarkedTroops: number;
}

export interface SeaZoneState {
  ownerId: string;
  ships: number;
  embarkedTroops: number;
}

export type NavalOrderKind = 'sail' | 'embark' | 'disembark';

export interface PendingNavalOrder {
  id: string;
  nationId: string;
  kind: NavalOrderKind;
  fromId: string; // provinceId (embark) or seaZoneId (sail/disembark)
  toId: string;   // seaZoneId (embark/sail) or provinceId (disembark)
  ships: number;  // >0 for sail, 0 for embark/disembark
  troops: number; // troops embarked, carried while sailing, or landed
}

export interface NavalBattleArrow {
  id: string;
  fromId: string;
  toId: string;
  kind: NavalOrderKind | 'naval_battle';
  attackerId: string;
  defenderId: string;
  won: boolean;
  color: string;
}

export type AirMissionKind = 'rebase' | 'air_superiority' | 'cas' | 'strat_bomb';

export interface PendingAirOrder {
  id: string;
  nationId: string;
  kind: AirMissionKind;
  fromId: string;
  toId: string;
  aircraft: number;
}

export interface AirBattleArrow {
  id: string;
  fromId: string;
  toId: string;
  kind: AirMissionKind | 'dogfight';
  attackerId: string;
  defenderId: string;
  won: boolean;
  color: string;
}

export interface RegionExchangeProposal {
  giveTerritoryIds: string[];
  receiveTerritoryIds: string[];
  giveGold: number;
  receiveGold: number;
}

export type DiplomaticOfferKind = 'alliance' | 'military_access' | 'trade_pact' | 'peace' | 'region_exchange';

export interface DiplomaticOffer {
  id: string;
  fromId: string;
  toId: string;
  kind: DiplomaticOfferKind;
  turn: number;
  summary: string;
  exchange?: RegionExchangeProposal;
}

export interface TerritoryStatic {
  id: string;
  iso2: string; // country ISO2 (for backward compat & national flag fallback)
  countryIso2: string;
  countryName: string;
  regionFlagId?: string;
  terrain: TerrainType;
  name: string;
  continent: string;
  pathD: string;
  centroid: [number, number];
  area: number;
  landNeighbors: string[];
  seaNeighbors: string[];
  adjacentSeaZones: string[];
  baseEconomy: number;
  baseManpower: number;
  lat: number;
  lon: number;
  path2d?: Path2D;
}

export const UNCLAIMED_BRUSH_ID = '__UNCLAIMED__';

export interface TerritoryState {
  id: string;
  ownerId: string | null;
  troops: number;
  economy: number; // 1..20
  barracks: number; // 0..5
  fortLevel: number; // 0..5
  airbaseLevel?: number; // 0..3
  aircraft?: number; // stationed squadrons
  stationedArmies?: Record<string, number>; // foreign passing armies (military access / vassals)
  unrest?: number; // 0..100
  coreNationId?: string | null;
  armor?: number;
  marines?: number;
  autoMarchToRally?: boolean;
  lastRebelFundTurn?: number;
}

export interface Nation {
  id: string;
  name: string;
  color: string;
  flag: FlagSpec;
  government: GovernmentId;
  motto: string;
  traits: TraitId[];
  capitalId: string | null;
  treasury: number;
  manpower: number;
  techLevel: number;
  techBranches?: TechBranches;
  stability: number; // 0..100
  warExhaustion?: number; // 0..100
  nukes?: number;
  rallyPointId?: string | null;
  reparations?: ReparationAgreement[];
  formedIds?: string[];
  lastCivilWarTurn?: number;
  isPlayer: boolean;
  isEliminated: boolean;

  // Vassalage
  overlordId: string | null;
  tributeRate: number; // 0.10 | 0.25 | 0.45
  loyalty: number; // 0..100
  vassalStance: VassalStance;
  syncColorWithOverlord: boolean;

  // Diplomacy
  allies: string[];
  atWarWith: string[];
  truces: Record<string, number>; // nationId -> turn when truce expires
  tradePacts: string[];
  militaryAccess: string[];
  relations: Record<string, number>; // -100..100
  aiPersonality: AiPersonality;
}

export interface PendingOrder {
  id: string;
  nationId: string;
  fromId: string;
  toId: string;
  troops: number;
  isSeaCrossing: boolean;
}

export interface BattleArrow {
  id: string;
  fromId: string;
  toId: string;
  attackerId: string;
  defenderId: string;
  attackerTroops: number;
  defenderTroops: number;
  won: boolean;
  color: string;
}

export type TurnEventKind =
  | 'war'
  | 'peace'
  | 'conquest'
  | 'vassal'
  | 'alliance'
  | 'economy'
  | 'rebellion'
  | 'system';

export interface TurnEvent {
  id: string;
  turn: number;
  kind: TurnEventKind;
  text: string;
  nationIds?: string[];
  focusTerritoryId?: string;
}

export interface ScenarioNationTemplate {
  id: string;
  name: string;
  color: string;
  flag: FlagSpec;
  government: GovernmentId;
  motto: string;
  traits?: TraitId[];
  capitalIso2?: string;
  capitalProvinceId?: string;
  capitalLonLat?: [number, number];
  territoryIso2s?: string[];
  provinceIds?: string[];
  provinceFilter?: (t: TerritoryStatic) => boolean;
  startingTreasury?: number;
  startingManpower?: number;
  startingTech?: number;
  troopsPerTerritory?: number;
  economyBoost?: number;
  overlordId?: string | null;
  tributeRate?: number;
  loyalty?: number;
  vassalStance?: VassalStance;
  allies?: string[];
  atWarWith?: string[];
  aiPersonality?: AiPersonality;
}

export interface ScenarioDef {
  id: string;
  title: string;
  era: string;
  startYear: number;
  monthsPerTurn: number;
  subtitle: string;
  description: string;
  featuredNationIds: string[];
  isShattered?: boolean;
  defaultUnclaimedRest?: boolean;
  nations: ScenarioNationTemplate[];
}

export interface NationCustomizationPatch {
  name?: string;
  color?: string;
  flag?: FlagSpec;
  government?: GovernmentId;
  motto?: string;
  traits?: TraitId[];
  syncColorWithOverlord?: boolean;
}

export interface GameState {
  scenarioId: string;
  scenarioTitle: string;
  turn: number;
  startYear: number;
  monthsPerTurn: number;
  difficulty: DifficultyLevel;
  playerNationId: string;
  territories: Record<string, TerritoryState>;
  nations: Record<string, Nation>;
  pendingOrders: PendingOrder[];
  lastTurnBattles: BattleArrow[];
  seaZones: Record<string, SeaZoneState | null>;
  pendingNavalOrders: PendingNavalOrder[];
  lastTurnNavalBattles?: NavalBattleArrow[];
  pendingAirOrders?: PendingAirOrder[];
  lastTurnAirBattles?: AirBattleArrow[];
  incomingOffers?: DiplomaticOffer[];
  observerMode?: boolean;
  warScores?: Record<string, number>;
  history?: TurnHistoryEntry[];
  lastTurnNukes?: NukeStrikeEffect[];
  events: TurnEvent[];
  victoryAchieved: boolean;
  sandboxContinued: boolean;
}
