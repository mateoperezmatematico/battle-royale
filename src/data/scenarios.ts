import type {
  DifficultyLevel,
  GameState,
  Nation,
  NationCustomizationPatch,
  NavalStack,
  ScenarioDef,
  ScenarioNationTemplate,
  TerritoryState,
  TerritoryStatic,
} from '../types/game';
import { WORLD_MAP } from './worldMap';
import { CURATED_FLAG_MAP } from './curatedFlags';
import { NATION_COLOR_PALETTE } from './governments';
import {
  CLASSICAL_117_EXTRA_NATIONS,
  COLD_WAR_EXTRA_NATIONS,
  MODERN_EXTRA_NATIONS,
  NAPOLEON_EXTRA_NATIONS,
  WW1_EXTRA_NATIONS,
} from './scenarioRosters';

const EAST_GERMANY_IDS = new Set(['DE_BB', 'DE_SN', 'DE_MV', 'DE_TH', 'DE_ST']);
const PRUSSIA_1812_IDS = new Set([
  'DE_BB', 'DE_MV', 'RU_KGD',
  'PL_PM', 'PL_ZP', 'PL_KP', 'PL_LB', 'PL_DS', 'PL_OP', 'PL_SL', 'PL_WN', 'PL_PD',
]);
const WW1_GERMAN_POLAND_IDS = new Set([
  'FR_ALS', 'RU_KGD',
  'PL_PM', 'PL_ZP', 'PL_KP', 'PL_WP', 'PL_LB', 'PL_DS', 'PL_OP', 'PL_SL', 'PL_WN',
]);
const NAPOLEON_ITALY_IDS = new Set(['IT_LOM', 'IT_VEN', 'IT_TRE', 'IT_FVG', 'IT_EMR', 'IT_MAR']);

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'modern-2026',
    title: 'Modern World',
    era: '2026 — Multipolar Era',
    startYear: 2026,
    monthsPerTurn: 3,
    subtitle: 'All 170+ sovereign nations across 1,100 real provinces',
    description:
      'Command any sovereign nation across 1,100 provinces. Launch coordinated multi-province assaults, defend mountain fortresses, or carve out iconic states like Bavaria, Scotland, Texas, or Catalonia as custom vassals.',
    featuredNationIds: ['US', 'CN', 'DE', 'FR', 'GB', 'RU', 'IN', 'JP', 'BR', 'TR'],
    nations: [
      {
        id: 'US',
        name: 'United States',
        color: '#2563eb',
        flag: { kind: 'niemela', id: 'US', name: 'United States' },
        government: 'federation',
        motto: 'E Pluribus Unum',
        traits: ['maritime_hegemony', 'industrial_engine'],
        capitalLonLat: [-77.0, 38.9],
        territoryIso2s: ['US', 'PR'],
        startingTreasury: 780,
        startingManpower: 420,
        startingTech: 3,
        troopsPerTerritory: 11,
        economyBoost: 1,
        allies: ['GB', 'CA', 'JP', 'KR', 'AU'],
        aiPersonality: 'balanced',
      },
      {
        id: 'CN',
        name: 'China',
        color: '#dc2626',
        flag: { kind: 'niemela', id: 'CN', name: 'China' },
        government: 'peoples_republic',
        motto: 'Harmony & Strength',
        traits: ['industrial_engine', 'blitz_logistics'],
        capitalLonLat: [116.4, 39.9],
        territoryIso2s: ['CN'],
        startingTreasury: 740,
        startingManpower: 480,
        startingTech: 3,
        troopsPerTerritory: 14,
        economyBoost: 1,
        aiPersonality: 'expansionist',
      },
      {
        id: 'GB',
        name: 'United Kingdom',
        color: '#be123c',
        flag: { kind: 'niemela', id: 'GB', name: 'United Kingdom' },
        government: 'kingdom',
        motto: 'Dieu et mon droit',
        traits: ['maritime_hegemony', 'diplomatic_corps'],
        capitalLonLat: [-0.12, 51.5],
        territoryIso2s: ['GB', 'FK'],
        startingTreasury: 520,
        startingManpower: 260,
        startingTech: 3,
        troopsPerTerritory: 14,
        allies: ['US', 'FR', 'CA', 'AU'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'FR',
        name: 'France',
        color: '#3b82f6',
        flag: { kind: 'niemela', id: 'FR', name: 'France' },
        government: 'republic',
        motto: 'Liberté, Égalité, Fraternité',
        traits: ['diplomatic_corps', 'iron_discipline'],
        capitalLonLat: [2.35, 48.85],
        territoryIso2s: ['FR', 'NC', 'GF'],
        startingTreasury: 510,
        startingManpower: 270,
        startingTech: 3,
        troopsPerTerritory: 13,
        allies: ['DE', 'GB'],
        aiPersonality: 'balanced',
      },
      {
        id: 'DE',
        name: 'Germany',
        color: '#475569',
        flag: { kind: 'niemela', id: 'DE', name: 'Germany' },
        government: 'federation',
        motto: 'Einigkeit und Recht und Freiheit',
        traits: ['industrial_engine', 'golden_treasury'],
        capitalLonLat: [13.4, 52.5],
        territoryIso2s: ['DE'],
        startingTreasury: 560,
        startingManpower: 280,
        startingTech: 3,
        troopsPerTerritory: 15,
        allies: ['FR', 'PL'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'RU',
        name: 'Russia',
        color: '#15803d',
        flag: { kind: 'niemela', id: 'RU', name: 'Russia' },
        government: 'empire',
        motto: 'Forward & Unyielding',
        traits: ['iron_discipline', 'fortress_mentality'],
        capitalLonLat: [37.6, 55.75],
        territoryIso2s: ['RU'],
        startingTreasury: 480,
        startingManpower: 380,
        startingTech: 2,
        troopsPerTerritory: 12,
        allies: ['BY'],
        aiPersonality: 'expansionist',
      },
      {
        id: 'IN',
        name: 'India',
        color: '#ea580c',
        flag: { kind: 'niemela', id: 'IN', name: 'India' },
        government: 'republic',
        motto: 'Satyameva Jayate',
        traits: ['blitz_logistics', 'industrial_engine'],
        capitalLonLat: [77.2, 28.6],
        territoryIso2s: ['IN'],
        startingTreasury: 540,
        startingManpower: 420,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'balanced',
      },
      {
        id: 'JP',
        name: 'Japan',
        color: '#e11d48',
        flag: { kind: 'niemela', id: 'JP', name: 'Japan' },
        government: 'kingdom',
        motto: 'Reiwa & Prosperity',
        traits: ['maritime_hegemony', 'industrial_engine'],
        capitalLonLat: [139.7, 35.7],
        territoryIso2s: ['JP'],
        startingTreasury: 540,
        startingManpower: 250,
        startingTech: 3,
        troopsPerTerritory: 14,
        allies: ['US', 'KR', 'AU'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'BR',
        name: 'Brazil',
        color: '#16a34a',
        flag: { kind: 'niemela', id: 'BR', name: 'Brazil' },
        government: 'federation',
        motto: 'Ordem e Progresso',
        traits: ['golden_treasury', 'blitz_logistics'],
        capitalLonLat: [-46.6, -23.5],
        territoryIso2s: ['BR'],
        startingTreasury: 440,
        startingManpower: 300,
        startingTech: 2,
        troopsPerTerritory: 12,
        aiPersonality: 'balanced',
      },
      {
        id: 'TR',
        name: 'Turkey',
        color: '#b91c1c',
        flag: { kind: 'niemela', id: 'TR', name: 'Turkey' },
        government: 'republic',
        motto: 'Peace at Home, Peace in the World',
        traits: ['iron_discipline', 'master_of_puppets'],
        capitalLonLat: [32.85, 39.9],
        territoryIso2s: ['TR'],
        startingTreasury: 410,
        startingManpower: 260,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'expansionist',
      },
      ...MODERN_EXTRA_NATIONS,
    ],
  },

  {
    id: 'ww1-1914',
    title: 'The Great War (1914)',
    era: '1914 — Age of Empires',
    startYear: 1914,
    monthsPerTurn: 2,
    subtitle: 'Full 1914 world: Central Powers, Entente Dominions, Americas & Asia',
    description:
      'Full 1914 globe across 1,100 provinces with era-accurate colonies and flags: German Empire in Alsace & Africa, Austria-Hungary across Galicia, Ottoman Caliphate, British Dominions, Belgian Congo, Dutch East Indies, Persia, Siam, and Latin America.',
    featuredNationIds: ['GER', 'AUH', 'OTT', 'BRI', 'FRA', 'RUS', 'ITA', 'JPN', 'USA', 'SER'],
    nations: [
      {
        id: 'GER',
        name: 'German Empire',
        color: '#475569',
        flag: { kind: 'niemela', id: 'DE_1918', name: 'Germany (1867–1918)' },
        government: 'empire',
        motto: 'Gott mit uns',
        traits: ['iron_discipline', 'industrial_engine'],
        capitalLonLat: [13.4, 52.5],
        provinceFilter: (t) => WW1_GERMAN_POLAND_IDS.has(t.id),
        territoryIso2s: ['DE', 'NA', 'TZ', 'CM', 'TG', 'BI', 'RW'],
        startingTreasury: 700,
        startingManpower: 420,
        startingTech: 3,
        troopsPerTerritory: 14,
        economyBoost: 1,
        allies: ['AUH', 'OTT'],
        atWarWith: ['FRA', 'RUS', 'SER', 'BRI'],
        aiPersonality: 'expansionist',
      },
      {
        id: 'AUH',
        name: 'Austria-Hungary',
        color: '#d97706',
        flag: { kind: 'niemela', id: 'austro-hungary', name: 'Austria-Hungary (1869–1918)' },
        government: 'empire',
        motto: 'Indivisibiliter ac Inseparabiliter',
        traits: ['fortress_mentality', 'diplomatic_corps'],
        capitalLonLat: [16.37, 48.2],
        provinceFilter: (t) =>
          (t.countryIso2 === 'RO' && t.lat > 45.7 && t.lon < 26.0) ||
          (t.countryIso2 === 'UA' && t.lon < 26.2) ||
          ['PL_MA', 'PL_PK'].includes(t.id),
        territoryIso2s: ['AT', 'HU', 'CZ', 'SK', 'HR', 'SI', 'BA'],
        startingTreasury: 540,
        startingManpower: 330,
        startingTech: 2,
        troopsPerTerritory: 13,
        allies: ['GER', 'OTT'],
        atWarWith: ['SER', 'RUS'],
        aiPersonality: 'defensive',
      },
      {
        id: 'OTT',
        name: 'Ottoman Empire',
        color: '#059669',
        flag: { kind: 'niemela', id: 'ottoman', name: 'Ottoman Empire (1844–1922)' },
        government: 'caliphate',
        motto: 'The Eternal State',
        traits: ['fortress_mentality', 'master_of_puppets'],
        capitalLonLat: [28.97, 41.0],
        territoryIso2s: ['TR', 'SY', 'IQ', 'JO', 'PS', 'IL', 'LB', 'SA', 'YE'],
        startingTreasury: 460,
        startingManpower: 300,
        startingTech: 2,
        troopsPerTerritory: 11,
        allies: ['GER', 'AUH'],
        atWarWith: ['RUS', 'BRI'],
        aiPersonality: 'defensive',
      },
      {
        id: 'BRI',
        name: 'British Empire',
        color: '#dc2626',
        flag: { kind: 'niemela', id: 'GB', name: 'United Kingdom' },
        government: 'empire',
        motto: 'Dieu et mon droit',
        traits: ['maritime_hegemony', 'master_of_puppets'],
        capitalLonLat: [-0.12, 51.5],
        territoryIso2s: ['GB', 'IE', 'NG', 'GH', 'KE', 'UG', 'SD', 'ZM', 'ZW', 'BW', 'MY', 'MM', 'PG', 'LK', 'GY', 'JM', 'BS', 'BZ', 'FK', 'SL', 'GM', 'LS', 'SZ', 'MW', 'SS', 'CY', 'KW', 'QA', 'AE', 'BN', 'FJ', 'SB', 'TT'],
        startingTreasury: 800,
        startingManpower: 380,
        startingTech: 3,
        troopsPerTerritory: 12,
        economyBoost: 1,
        allies: ['FRA', 'RUS', 'JPN'],
        atWarWith: ['GER', 'OTT'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'DOM_CA',
        name: 'Dominion of Canada',
        color: '#ef4444',
        flag: { kind: 'niemela', id: 'CA_1921', name: 'Canada (1868–1921)' },
        government: 'federation',
        motto: 'A Mari Usque ad Mare',
        traits: ['blitz_logistics'],
        capitalLonLat: [-79.4, 43.7],
        territoryIso2s: ['CA'],
        startingTreasury: 300,
        startingManpower: 190,
        startingTech: 2,
        troopsPerTerritory: 11,
        overlordId: 'BRI',
        tributeRate: 0.25,
        loyalty: 82,
        vassalStance: 'supportive',
        aiPersonality: 'balanced',
      },
      {
        id: 'DOM_AU',
        name: 'Commonwealth of Australia',
        color: '#f87171',
        flag: { kind: 'niemela', id: 'AU_1908', name: 'Australia (1903–1908)' },
        government: 'federation',
        motto: 'Advance Australia',
        traits: ['maritime_hegemony'],
        capitalLonLat: [151.2, -33.8],
        territoryIso2s: ['AU', 'NZ'],
        startingTreasury: 280,
        startingManpower: 170,
        startingTech: 2,
        troopsPerTerritory: 11,
        overlordId: 'BRI',
        tributeRate: 0.25,
        loyalty: 84,
        vassalStance: 'supportive',
        aiPersonality: 'balanced',
      },
      {
        id: 'RAJ',
        name: 'British Raj',
        color: '#ea580c',
        flag: { kind: 'niemela', id: 'british-east-india_1858', name: 'British India' },
        government: 'grand_duchy',
        motto: 'Heaven’s Light Our Guide',
        traits: ['blitz_logistics'],
        capitalLonLat: [77.2, 28.6],
        territoryIso2s: ['IN', 'PK', 'BD'],
        startingTreasury: 360,
        startingManpower: 320,
        startingTech: 2,
        troopsPerTerritory: 11,
        overlordId: 'BRI',
        tributeRate: 0.25,
        loyalty: 70,
        vassalStance: 'supportive',
        aiPersonality: 'defensive',
      },
      {
        id: 'EGY_V',
        name: 'Sultanate of Egypt',
        color: '#b91c1c',
        flag: { kind: 'niemela', id: 'EG_1922', name: 'Egypt (1882–1922)' },
        government: 'kingdom',
        motto: 'Nile Protectorate',
        traits: ['golden_treasury'],
        capitalLonLat: [31.2, 30.0],
        territoryIso2s: ['EG'],
        startingTreasury: 210,
        startingManpower: 140,
        startingTech: 2,
        troopsPerTerritory: 13,
        overlordId: 'BRI',
        tributeRate: 0.25,
        loyalty: 66,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'ZAF_V',
        name: 'Union of South Africa',
        color: '#fb7185',
        flag: { kind: 'niemela', id: 'ZA_1928', name: 'Union of South Africa (1910–1928)' },
        government: 'confederation',
        motto: 'Ex Unitate Vires',
        traits: ['iron_discipline'],
        capitalLonLat: [28.0, -26.2],
        territoryIso2s: ['ZA'],
        startingTreasury: 220,
        startingManpower: 150,
        startingTech: 2,
        troopsPerTerritory: 13,
        overlordId: 'BRI',
        tributeRate: 0.25,
        loyalty: 75,
        vassalStance: 'aggressive',
        aiPersonality: 'balanced',
      },
      {
        id: 'FRA',
        name: 'French Third Republic',
        color: '#2563eb',
        flag: { kind: 'niemela', id: 'FR', name: 'France' },
        government: 'republic',
        motto: 'Liberté, Égalité, Fraternité',
        traits: ['fortress_mentality', 'diplomatic_corps'],
        capitalLonLat: [2.35, 48.85],
        territoryIso2s: ['FR', 'DZ', 'ML', 'SN', 'NE', 'TD', 'CI', 'BF', 'GN', 'CG', 'GA', 'MG', 'VN', 'KH', 'LA', 'GF', 'NC', 'DJ', 'MR', 'BJ', 'CF', 'VU'],
        startingTreasury: 640,
        startingManpower: 360,
        startingTech: 3,
        troopsPerTerritory: 12,
        allies: ['BRI', 'RUS', 'SER'],
        atWarWith: ['GER'],
        aiPersonality: 'balanced',
      },
      {
        id: 'MAR_V',
        name: 'French Morocco',
        color: '#60a5fa',
        flag: { kind: 'niemela', id: 'MA', name: 'Morocco' },
        government: 'grand_duchy',
        motto: 'Protectorate of Morocco',
        capitalLonLat: [-6.8, 34.0],
        territoryIso2s: ['MA'],
        startingTreasury: 160,
        startingManpower: 110,
        startingTech: 1,
        troopsPerTerritory: 12,
        overlordId: 'FRA',
        tributeRate: 0.25,
        loyalty: 68,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'TUN_V',
        name: 'Beylik of Tunis',
        color: '#93c5fd',
        flag: { kind: 'niemela', id: 'TN', name: 'Tunisia' },
        government: 'grand_duchy',
        motto: 'Protectorate of Tunis',
        capitalLonLat: [10.1, 36.8],
        territoryIso2s: ['TN'],
        startingTreasury: 140,
        startingManpower: 100,
        startingTech: 1,
        troopsPerTerritory: 14,
        overlordId: 'FRA',
        tributeRate: 0.25,
        loyalty: 70,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'RUS',
        name: 'Russian Empire',
        color: '#15803d',
        flag: { kind: 'niemela', id: 'RU_1918', name: 'Russia (1896–1918)' },
        government: 'empire',
        motto: 'God Is With Us',
        traits: ['blitz_logistics', 'iron_discipline'],
        capitalLonLat: [30.3, 59.9],
        territoryIso2s: ['RU', 'UA', 'BY', 'PL', 'EE', 'LV', 'LT', 'MD', 'GE', 'AM', 'AZ', 'KZ', 'UZ', 'TM', 'KG', 'TJ'],
        startingTreasury: 660,
        startingManpower: 490,
        startingTech: 2,
        troopsPerTerritory: 11,
        allies: ['FRA', 'BRI', 'SER'],
        atWarWith: ['GER', 'AUH', 'OTT'],
        aiPersonality: 'expansionist',
      },
      {
        id: 'FIN_V',
        name: 'Grand Duchy of Finland',
        color: '#4ade80',
        flag: { kind: 'niemela', id: 'FI_1918', name: 'Finland (1917–1918)' },
        government: 'grand_duchy',
        motto: 'Northern Duchy',
        capitalLonLat: [24.9, 60.2],
        territoryIso2s: ['FI'],
        startingTreasury: 180,
        startingManpower: 110,
        startingTech: 2,
        troopsPerTerritory: 13,
        overlordId: 'RUS',
        tributeRate: 0.1,
        loyalty: 58,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'SER',
        name: 'Kingdom of Serbia',
        color: '#7c3aed',
        flag: { kind: 'niemela', id: 'kingdom-of-serbia', name: 'Kingdom of Serbia' },
        government: 'kingdom',
        motto: 'For King and Fatherland',
        traits: ['fortress_mentality', 'iron_discipline'],
        capitalLonLat: [20.45, 44.8],
        territoryIso2s: ['RS', 'MK', 'XK'],
        startingTreasury: 240,
        startingManpower: 160,
        startingTech: 2,
        troopsPerTerritory: 18,
        allies: ['RUS', 'FRA'],
        atWarWith: ['AUH', 'GER'],
        aiPersonality: 'defensive',
      },
      {
        id: 'ITA',
        name: 'Kingdom of Italy',
        color: '#10b981',
        flag: { kind: 'niemela', id: 'IT_1946', name: 'Italy (1861–1946)' },
        government: 'kingdom',
        motto: 'Fert',
        traits: ['maritime_hegemony', 'diplomatic_corps'],
        capitalLonLat: [12.5, 41.9],
        territoryIso2s: ['IT', 'LY', 'ER', 'SO'],
        startingTreasury: 440,
        startingManpower: 260,
        startingTech: 2,
        troopsPerTerritory: 12,
        aiPersonality: 'balanced',
      },
      {
        id: 'JPN',
        name: 'Empire of Japan',
        color: '#be123c',
        flag: { kind: 'niemela', id: 'empire-of-japan', name: 'Empire of Japan' },
        government: 'shogunate',
        motto: 'Fukoku Kyōhei',
        traits: ['maritime_hegemony', 'iron_discipline'],
        capitalLonLat: [139.7, 35.7],
        territoryIso2s: ['JP', 'KR', 'KP', 'TW'],
        startingTreasury: 510,
        startingManpower: 300,
        startingTech: 3,
        troopsPerTerritory: 14,
        allies: ['BRI'],
        aiPersonality: 'expansionist',
      },
      {
        id: 'USA',
        name: 'United States',
        color: '#1d4ed8',
        flag: { kind: 'niemela', id: 'US_1912', name: 'United States (1908–1912)' },
        government: 'federation',
        motto: 'E Pluribus Unum',
        traits: ['golden_treasury', 'industrial_engine'],
        capitalLonLat: [-77.0, 38.9],
        territoryIso2s: ['US', 'PH', 'PR'],
        startingTreasury: 720,
        startingManpower: 340,
        startingTech: 3,
        troopsPerTerritory: 11,
        aiPersonality: 'mercantile',
      },
      {
        id: 'CHN',
        name: 'Republic of China',
        color: '#ca8a04',
        flag: { kind: 'niemela', id: 'republic-of-china_1928', name: 'Republic of China (1912–1928)' },
        government: 'republic',
        motto: 'Five Races Under One Union',
        traits: ['blitz_logistics'],
        capitalLonLat: [116.4, 39.9],
        territoryIso2s: ['CN'],
        startingTreasury: 410,
        startingManpower: 390,
        startingTech: 1,
        troopsPerTerritory: 12,
        aiPersonality: 'defensive',
      },
      ...WW1_EXTRA_NATIONS,
    ],
  },

  {
    id: 'napoleon-1812',
    title: 'Napoleonic Wars (1812)',
    era: '1812 — Age of Coalition',
    startYear: 1812,
    monthsPerTurn: 2,
    subtitle: 'Coalitions, Viceroyalties, Asia & historical African realms + unclaimed frontiers',
    description:
      'Napoleon & his vassals battle Britain, Russia & Austria; Spanish Viceroyalties span the Americas; and African & Oceanic realms hold their true 1812 cores surrounded by colonizable Sahara, Congo, interior Africa & Pacific frontiers.',
    featuredNationIds: ['FR_EMP', 'BRI', 'RUS_EMP', 'AUS_EMP', 'PRU', 'OTT_1812', 'QING', 'USA_1812'],
    defaultUnclaimedRest: true,
    nations: [
      {
        id: 'FR_EMP',
        name: 'First French Empire',
        color: '#1d4ed8',
        flag: { kind: 'niemela', id: 'FR_1794', name: 'France (1790–1794)' },
        government: 'empire',
        motto: 'Honneur et Patrie',
        traits: ['iron_discipline', 'master_of_puppets'],
        capitalLonLat: [2.35, 48.85],
        provinceIds: ['IT_PIE', 'IT_LIG', 'IT_TOS', 'IT_UMB', 'IT_LAZ', 'IT_VDA'],
        territoryIso2s: ['FR', 'BE', 'NL', 'LU', 'CH', 'GF'],
        startingTreasury: 720,
        startingManpower: 420,
        startingTech: 3,
        troopsPerTerritory: 14,
        economyBoost: 2,
        atWarWith: ['BRI', 'RUS_EMP', 'PT_K'],
        aiPersonality: 'expansionist',
      },
      {
        id: 'PRU',
        name: 'Kingdom of Prussia',
        color: '#334155',
        flag: { kind: 'niemela', id: 'prussia_1892', name: 'Kingdom of Prussia (1803–1892)' },
        government: 'kingdom',
        motto: 'Suum Cuique',
        traits: ['iron_discipline', 'fortress_mentality'],
        capitalLonLat: [13.4, 52.5],
        provinceFilter: (t) => PRUSSIA_1812_IDS.has(t.id),
        startingTreasury: 440,
        startingManpower: 280,
        startingTech: 3,
        troopsPerTerritory: 16,
        aiPersonality: 'expansionist',
      },
      {
        id: 'RHINE',
        name: 'Confederation of the Rhine',
        color: '#3b82f6',
        flag: { kind: 'niemela', id: 'kingdom-of-westphalia', name: 'Kingdom of Westphalia (1807–1813)' },
        government: 'confederation',
        motto: 'Client State of France',
        traits: ['industrial_engine'],
        capitalLonLat: [11.5, 48.1],
        provinceFilter: (t) => t.countryIso2 === 'DE' && !PRUSSIA_1812_IDS.has(t.id),
        startingTreasury: 340,
        startingManpower: 240,
        startingTech: 2,
        troopsPerTerritory: 13,
        overlordId: 'FR_EMP',
        tributeRate: 0.25,
        loyalty: 74,
        vassalStance: 'aggressive',
        aiPersonality: 'balanced',
      },
      {
        id: 'ITA_NAP',
        name: 'Kingdom of Italy',
        color: '#60a5fa',
        flag: { kind: 'niemela', id: 'kingdom-of-italy-napoleonic', name: 'Kingdom of Italy (1805–1814)' },
        government: 'kingdom',
        motto: 'Dio me la diede, guai a chi la tocca',
        traits: ['golden_treasury'],
        capitalLonLat: [9.2, 45.4],
        provinceFilter: (t) => NAPOLEON_ITALY_IDS.has(t.id),
        startingTreasury: 290,
        startingManpower: 180,
        startingTech: 2,
        troopsPerTerritory: 15,
        overlordId: 'FR_EMP',
        tributeRate: 0.25,
        loyalty: 78,
        vassalStance: 'supportive',
        aiPersonality: 'balanced',
      },
      {
        id: 'WARSAW',
        name: 'Duchy of Warsaw',
        color: '#93c5fd',
        flag: { kind: 'niemela', id: 'crown-of-the-kingdom-of-poland', name: 'Crown of Poland' },
        government: 'grand_duchy',
        motto: 'Pro Fide, Lege et Rege',
        traits: ['iron_discipline'],
        capitalLonLat: [21.0, 52.2],
        provinceIds: ['PL_MZ', 'PL_LD', 'PL_WP', 'PL_LU', 'PL_SK', 'PL_MA', 'PL_PK'],
        startingTreasury: 250,
        startingManpower: 190,
        startingTech: 2,
        troopsPerTerritory: 16,
        overlordId: 'FR_EMP',
        tributeRate: 0.1,
        loyalty: 88,
        vassalStance: 'aggressive',
        aiPersonality: 'expansionist',
      },
      {
        id: 'ESP_NAP',
        name: 'Kingdom of Spain',
        color: '#fbbf24',
        flag: { kind: 'niemela', id: 'ES_1931', name: 'Spain (1785–1931)' },
        government: 'kingdom',
        motto: 'Plus Ultra',
        traits: ['maritime_hegemony'],
        capitalLonLat: [-3.7, 40.4],
        territoryIso2s: ['ES', 'GQ'],
        startingTreasury: 420,
        startingManpower: 260,
        startingTech: 2,
        troopsPerTerritory: 11,
        overlordId: 'FR_EMP',
        tributeRate: 0.25,
        loyalty: 52,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'BRI',
        name: 'British Empire',
        color: '#dc2626',
        flag: { kind: 'niemela', id: 'GB', name: 'United Kingdom' },
        government: 'kingdom',
        motto: 'Rule, Britannia!',
        traits: ['maritime_hegemony', 'golden_treasury'],
        capitalLonLat: [-0.12, 51.5],
        provinceIds: ['ZA_WC', 'ZA_EC', 'ZA_NC', 'AU_R7', 'AU_R8', 'AU_R4', 'AU_R6'],
        provinceFilter: (t) => t.countryIso2 === 'US' && t.lon <= -104 && t.lat >= 42 && t.lat < 55,
        territoryIso2s: ['GB', 'IE', 'CA', 'IN', 'BD', 'LK', 'JM', 'BS', 'TT', 'BZ', 'GY', 'FK', 'SL', 'GM', 'MY'],
        startingTreasury: 720,
        startingManpower: 320,
        startingTech: 3,
        troopsPerTerritory: 12,
        allies: ['RUS_EMP', 'PT_K'],
        atWarWith: ['FR_EMP'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'RUS_EMP',
        name: 'Russian Empire',
        color: '#15803d',
        flag: { kind: 'niemela', id: 'RU_1896', name: 'Russia (1858–1896)' },
        government: 'empire',
        motto: 'With God and Sword',
        traits: ['fortress_mentality', 'blitz_logistics'],
        capitalLonLat: [30.3, 59.9],
        provinceFilter: (t) => t.countryIso2 === 'US' && t.lat >= 55,
        territoryIso2s: ['RU', 'FI', 'EE', 'LV', 'LT', 'BY', 'UA', 'MD', 'GE', 'KZ'],
        startingTreasury: 600,
        startingManpower: 430,
        startingTech: 2,
        troopsPerTerritory: 12,
        allies: ['BRI', 'SWE_K'],
        atWarWith: ['FR_EMP'],
        aiPersonality: 'defensive',
      },
      {
        id: 'AUS_EMP',
        name: 'Austrian Empire',
        color: '#eab308',
        flag: { kind: 'niemela', id: 'austrian-empire', name: 'Austrian Empire (1804–1867)' },
        government: 'empire',
        motto: 'Austriae est imperare orbi universo',
        traits: ['diplomatic_corps', 'fortress_mentality'],
        capitalLonLat: [16.37, 48.2],
        provinceFilter: (t) =>
          (t.countryIso2 === 'RO' && t.lat > 45.7 && t.lon < 26.0) ||
          (t.countryIso2 === 'UA' && t.lon < 26.2),
        territoryIso2s: ['AT', 'HU', 'CZ', 'SK', 'HR', 'SI'],
        startingTreasury: 480,
        startingManpower: 290,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'balanced',
      },
      {
        id: 'OTT_1812',
        name: 'Ottoman Empire',
        color: '#059669',
        flag: { kind: 'niemela', id: 'ottoman', name: 'Ottoman Empire (1844–1922)' },
        government: 'caliphate',
        motto: 'Sublime Porte',
        traits: ['master_of_puppets', 'fortress_mentality'],
        capitalLonLat: [28.97, 41.0],
        provinceFilter: (t) => t.countryIso2 === 'LY' && t.lat >= 29.0,
        territoryIso2s: ['TR', 'GR', 'BG', 'RO', 'RS', 'BA', 'AL', 'ME', 'MK', 'XK', 'CY', 'SY', 'IQ', 'IL', 'PS', 'JO', 'LB', 'EG', 'TN', 'YE'],
        startingTreasury: 500,
        startingManpower: 330,
        startingTech: 1,
        troopsPerTerritory: 11,
        aiPersonality: 'defensive',
      },
      {
        id: 'SWE_K',
        name: 'Kingdom of Sweden',
        color: '#0284c7',
        flag: { kind: 'niemela', id: 'SE_1905', name: 'Sweden (1844–1905)' },
        government: 'kingdom',
        motto: 'For Sweden — With the Times',
        traits: ['iron_discipline', 'maritime_hegemony'],
        capitalLonLat: [18.0, 59.3],
        territoryIso2s: ['SE'],
        startingTreasury: 310,
        startingManpower: 170,
        startingTech: 2,
        troopsPerTerritory: 13,
        allies: ['BRI', 'RUS_EMP'],
        aiPersonality: 'balanced',
      },
      {
        id: 'PT_K',
        name: 'Kingdom of Portugal',
        color: '#0d9488',
        flag: { kind: 'niemela', id: 'PT_1910', name: 'Portugal (Kingdom, 1830–1910)' },
        government: 'kingdom',
        motto: 'In Hoc Signo Vinces',
        traits: ['maritime_hegemony'],
        capitalLonLat: [-9.1, 38.7],
        provinceIds: ['AO_R3', 'AO_R5', 'MZ_R1', 'MZ_R4', 'MZ_R6'],
        territoryIso2s: ['PT', 'BR', 'GW', 'TL'],
        startingTreasury: 390,
        startingManpower: 210,
        startingTech: 2,
        troopsPerTerritory: 12,
        allies: ['BRI'],
        atWarWith: ['FR_EMP'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'QING',
        name: 'Qing Empire',
        color: '#eab308',
        flag: { kind: 'niemela', id: 'qing', name: 'Qing Dynasty (1889–1912)' },
        government: 'empire',
        motto: 'Mandate of Heaven',
        traits: ['golden_treasury', 'blitz_logistics'],
        capitalLonLat: [116.4, 39.9],
        territoryIso2s: ['CN', 'MN', 'TW'],
        startingTreasury: 640,
        startingManpower: 460,
        startingTech: 1,
        troopsPerTerritory: 13,
        aiPersonality: 'defensive',
      },
      {
        id: 'USA_1812',
        name: 'United States',
        color: '#2563eb',
        flag: { kind: 'niemela', id: 'US_1818', name: 'United States (1795–1818)' },
        government: 'republic',
        motto: 'E Pluribus Unum',
        traits: ['maritime_hegemony'],
        capitalLonLat: [-77.0, 38.9],
        provinceFilter: (t) => t.countryIso2 === 'US' && t.lon > -104 && t.lat < 55,
        startingTreasury: 420,
        startingManpower: 230,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'mercantile',
      },
      ...NAPOLEON_EXTRA_NATIONS,
    ],
  },

  {
    id: 'cold-war-1962',
    title: 'Cold War (1962)',
    era: '1962 — Divided Germany & Iron Curtain',
    startYear: 1962,
    monthsPerTurn: 3,
    subtitle: 'Full 1962 globe: NATO, Warsaw Pact, Divided Vietnam & Non-Aligned Bloc',
    description:
      'Every state on Earth in 1962: divided Germany & Vietnam, Cuba, Soviet Warsaw Pact, British Federation of Rhodesia & Nyasaland, Portuguese Overseas Provinces, East Pakistan, and newly independent Africa.',
    featuredNationIds: ['USA_CW', 'USSR', 'PRC', 'GBR_CW', 'FRA_CW', 'DEU_CW', 'DDR_WP', 'IND_CW', 'UAR', 'YUG'],
    nations: [
      {
        id: 'USA_CW',
        name: 'United States',
        color: '#2563eb',
        flag: { kind: 'niemela', id: 'US', name: 'United States' },
        government: 'federation',
        motto: 'In God We Trust',
        traits: ['maritime_hegemony', 'industrial_engine'],
        capitalLonLat: [-77.0, 38.9],
        territoryIso2s: ['US', 'PR'],
        startingTreasury: 820,
        startingManpower: 400,
        startingTech: 4,
        troopsPerTerritory: 12,
        economyBoost: 2,
        allies: ['GBR_CW', 'FRA_CW', 'DEU_CW', 'CAN_CW', 'JPN_CW'],
        aiPersonality: 'balanced',
      },
      {
        id: 'USSR',
        name: 'Soviet Union',
        color: '#b91c1c',
        flag: { kind: 'niemela', id: 'SUHH_1991', name: 'Soviet Union' },
        government: 'peoples_republic',
        motto: 'Workers of the World, Unite!',
        traits: ['iron_discipline', 'master_of_puppets'],
        capitalLonLat: [37.6, 55.75],
        territoryIso2s: ['RU', 'UA', 'BY', 'EE', 'LV', 'LT', 'MD', 'GE', 'AM', 'AZ', 'KZ', 'UZ', 'TM', 'KG', 'TJ'],
        startingTreasury: 760,
        startingManpower: 480,
        startingTech: 4,
        troopsPerTerritory: 12,
        economyBoost: 1,
        aiPersonality: 'expansionist',
      },
      {
        id: 'DDR_WP',
        name: 'East Germany',
        color: '#dc2626',
        flag: { kind: 'niemela', id: 'DDDE_1990', name: 'East Germany (1959–1990)' },
        government: 'peoples_republic',
        motto: 'Proletarier aller Länder, vereinigt euch!',
        traits: ['industrial_engine', 'iron_discipline'],
        capitalLonLat: [13.4, 52.5],
        provinceFilter: (t) => EAST_GERMANY_IDS.has(t.id),
        startingTreasury: 280,
        startingManpower: 180,
        startingTech: 3,
        troopsPerTerritory: 17,
        overlordId: 'USSR',
        tributeRate: 0.25,
        loyalty: 76,
        vassalStance: 'supportive',
        aiPersonality: 'defensive',
      },
      {
        id: 'DEU_CW',
        name: 'West Germany',
        color: '#64748b',
        flag: { kind: 'niemela', id: 'DE', name: 'Germany' },
        government: 'federation',
        motto: 'Wirtschaftswunder',
        traits: ['industrial_engine', 'golden_treasury'],
        capitalLonLat: [7.1, 50.7],
        provinceFilter: (t) => t.countryIso2 === 'DE' && !EAST_GERMANY_IDS.has(t.id),
        startingTreasury: 540,
        startingManpower: 260,
        startingTech: 3,
        troopsPerTerritory: 16,
        allies: ['USA_CW', 'FRA_CW'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'POL_WP',
        name: 'Polish People’s Republic',
        color: '#ef4444',
        flag: { kind: 'niemela', id: 'PL', name: 'Poland' },
        government: 'peoples_republic',
        motto: 'Warsaw Pact Member',
        traits: ['fortress_mentality'],
        capitalLonLat: [21.0, 52.2],
        territoryIso2s: ['PL'],
        startingTreasury: 260,
        startingManpower: 190,
        startingTech: 3,
        troopsPerTerritory: 14,
        overlordId: 'USSR',
        tributeRate: 0.25,
        loyalty: 74,
        vassalStance: 'supportive',
        aiPersonality: 'defensive',
      },
      {
        id: 'CSH_WP',
        name: 'Czechoslovakia',
        color: '#f87171',
        flag: { kind: 'niemela', id: 'CSHH', name: 'Czechoslovakia (1918–1992)' },
        government: 'peoples_republic',
        motto: 'Truth Prevails',
        traits: ['industrial_engine'],
        capitalLonLat: [14.4, 50.1],
        territoryIso2s: ['CZ', 'SK'],
        startingTreasury: 240,
        startingManpower: 150,
        startingTech: 3,
        troopsPerTerritory: 14,
        overlordId: 'USSR',
        tributeRate: 0.25,
        loyalty: 72,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'HUN_WP',
        name: 'Hungarian People’s Republic',
        color: '#fb7185',
        flag: { kind: 'niemela', id: 'HU_1989', name: 'Hungary (1957–1989)' },
        government: 'peoples_republic',
        motto: 'Warsaw Pact Member',
        capitalLonLat: [19.0, 47.5],
        territoryIso2s: ['HU'],
        startingTreasury: 190,
        startingManpower: 120,
        startingTech: 2,
        troopsPerTerritory: 15,
        overlordId: 'USSR',
        tributeRate: 0.25,
        loyalty: 62,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'ROU_WP',
        name: 'Socialist Romania',
        color: '#f59e0b',
        flag: { kind: 'niemela', id: 'RO_1989', name: 'Romania (1965–1989)' },
        government: 'peoples_republic',
        motto: 'Warsaw Pact Member',
        capitalLonLat: [26.1, 44.4],
        territoryIso2s: ['RO'],
        startingTreasury: 200,
        startingManpower: 140,
        startingTech: 2,
        troopsPerTerritory: 13,
        overlordId: 'USSR',
        tributeRate: 0.25,
        loyalty: 64,
        vassalStance: 'defensive',
        aiPersonality: 'defensive',
      },
      {
        id: 'BGR_WP',
        name: 'People’s Rep. Bulgaria',
        color: '#10b981',
        flag: { kind: 'niemela', id: 'BG', name: 'Bulgaria' },
        government: 'peoples_republic',
        motto: 'Unity Makes Strength',
        capitalLonLat: [23.3, 42.7],
        territoryIso2s: ['BG'],
        startingTreasury: 170,
        startingManpower: 110,
        startingTech: 2,
        troopsPerTerritory: 14,
        overlordId: 'USSR',
        tributeRate: 0.25,
        loyalty: 78,
        vassalStance: 'supportive',
        aiPersonality: 'defensive',
      },
      {
        id: 'PRC',
        name: 'People’s Rep. of China',
        color: '#dc2626',
        flag: { kind: 'niemela', id: 'CN', name: 'China' },
        government: 'peoples_republic',
        motto: 'Serve the People',
        traits: ['blitz_logistics', 'iron_discipline'],
        capitalLonLat: [116.4, 39.9],
        territoryIso2s: ['CN'],
        startingTreasury: 580,
        startingManpower: 450,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'expansionist',
      },
      {
        id: 'GBR_CW',
        name: 'United Kingdom',
        color: '#e11d48',
        flag: { kind: 'niemela', id: 'GB', name: 'United Kingdom' },
        government: 'kingdom',
        motto: 'Dieu et mon droit',
        traits: ['maritime_hegemony', 'diplomatic_corps'],
        capitalLonLat: [-0.12, 51.5],
        territoryIso2s: ['GB', 'FK', 'KE', 'UG', 'BW', 'LS', 'SZ', 'GM', 'GY', 'BZ', 'BS', 'FJ', 'SB', 'BN', 'QA', 'AE'],
        startingTreasury: 500,
        startingManpower: 240,
        startingTech: 3,
        troopsPerTerritory: 14,
        allies: ['USA_CW', 'FRA_CW', 'CAN_CW'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'FRA_CW',
        name: 'France',
        color: '#3b82f6',
        flag: { kind: 'niemela', id: 'FR', name: 'France' },
        government: 'republic',
        motto: 'Liberté, Égalité, Fraternité',
        traits: ['diplomatic_corps'],
        capitalLonLat: [2.35, 48.85],
        territoryIso2s: ['FR', 'NC', 'GF', 'DJ', 'VU'],
        startingTreasury: 480,
        startingManpower: 240,
        startingTech: 3,
        troopsPerTerritory: 13,
        allies: ['USA_CW', 'GBR_CW', 'DEU_CW'],
        aiPersonality: 'balanced',
      },
      {
        id: 'CAN_CW',
        name: 'Canada',
        color: '#f43f5e',
        flag: { kind: 'niemela', id: 'CA_1957', name: 'Canada (1921–1957)' },
        government: 'federation',
        motto: 'A Mari Usque ad Mare',
        traits: ['golden_treasury'],
        capitalLonLat: [-75.7, 45.4],
        territoryIso2s: ['CA'],
        startingTreasury: 420,
        startingManpower: 200,
        startingTech: 3,
        troopsPerTerritory: 11,
        allies: ['USA_CW', 'GBR_CW'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'JPN_CW',
        name: 'Japan',
        color: '#db2777',
        flag: { kind: 'niemela', id: 'JP_1999', name: 'Japan (1870–1999)' },
        government: 'republic',
        motto: 'Pacific Miracle',
        traits: ['industrial_engine', 'golden_treasury'],
        capitalLonLat: [139.7, 35.7],
        territoryIso2s: ['JP'],
        startingTreasury: 500,
        startingManpower: 220,
        startingTech: 3,
        troopsPerTerritory: 13,
        allies: ['USA_CW'],
        aiPersonality: 'mercantile',
      },
      {
        id: 'YUG',
        name: 'SFR Yugoslavia',
        color: '#7c3aed',
        flag: { kind: 'niemela', id: 'YUCS_1992', name: 'Yugoslavia (1946–1992)' },
        government: 'peoples_republic',
        motto: 'Brotherhood and Unity',
        traits: ['fortress_mentality', 'diplomatic_corps'],
        capitalLonLat: [20.45, 44.8],
        territoryIso2s: ['RS', 'HR', 'SI', 'BA', 'ME', 'MK', 'XK'],
        startingTreasury: 340,
        startingManpower: 220,
        startingTech: 2,
        troopsPerTerritory: 14,
        aiPersonality: 'balanced',
      },
      {
        id: 'IND_CW',
        name: 'India',
        color: '#ea580c',
        flag: { kind: 'niemela', id: 'IN', name: 'India' },
        government: 'republic',
        motto: 'Non-Aligned Movement',
        traits: ['blitz_logistics', 'diplomatic_corps'],
        capitalLonLat: [77.2, 28.6],
        territoryIso2s: ['IN'],
        startingTreasury: 440,
        startingManpower: 360,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'balanced',
      },
      {
        id: 'UAR',
        name: 'United Arab Republic',
        color: '#059669',
        flag: { kind: 'niemela', id: 'united-arab-republic', name: 'United Arab Republic' },
        government: 'republic',
        motto: 'Pan-Arab Unity',
        traits: ['diplomatic_corps'],
        capitalLonLat: [31.2, 30.0],
        territoryIso2s: ['EG', 'SY'],
        startingTreasury: 340,
        startingManpower: 220,
        startingTech: 2,
        troopsPerTerritory: 14,
        aiPersonality: 'expansionist',
      },
      ...COLD_WAR_EXTRA_NATIONS,
    ],
  },

  {
    id: 'pax-romana-117',
    title: 'Classical Empires (117 AD)',
    era: '117 AD — Antiquity',
    startYear: 117,
    monthsPerTurn: 6,
    subtitle: '26 Classical Civilizations across Eurasia, Africa & the Americas + Unclaimed Frontiers',
    description:
      'Command the Roman Empire at Trajan’s height, Parthia, Han Dynasty, Kushan, Satavahana, Sarmatia, Aksum, Kush, Teotihuacan, Classic Maya, or Moche—while Siberia, North America, the Amazon, and Oceania remain colonizable wilderness.',
    featuredNationIds: ['ROME', 'PARTHIA', 'HAN', 'KUSHAN', 'SATAVAHANA', 'GERMANIA', 'SARMATIA', 'AKSUM', 'TEOTIHUACAN', 'MAYA_117', 'MOCHE_117', 'CALEDONIA', 'GOGURYEO_117', 'YAYOI_117'],
    defaultUnclaimedRest: true,
    nations: [
      {
        id: 'CALEDONIA',
        name: 'Caledonia (Picts)',
        color: '#0284c7',
        flag: { kind: 'niemela', id: 'GB-SCT', name: 'Scotland' },
        government: 'confederation',
        motto: 'Unconquered North',
        traits: ['fortress_mentality', 'iron_discipline'],
        capitalLonLat: [-4.2, 57.0],
        provinceFilter: (t) => t.countryIso2 === 'GB' && t.lat >= 55.3,
        startingTreasury: 210,
        startingManpower: 150,
        startingTech: 2,
        troopsPerTerritory: 22,
        aiPersonality: 'defensive',
      },
      {
        id: 'ROME',
        name: 'Roman Empire',
        color: '#be123c',
        flag: { kind: 'niemela', id: 'roman-empire', name: 'Roman Empire (vexillum)' },
        government: 'empire',
        motto: 'Senatus Populusque Romanus',
        traits: ['iron_discipline', 'master_of_puppets'],
        capitalLonLat: [12.5, 41.9],
        provinceFilter: (t) => t.countryIso2 === 'GB' && t.lat < 55.3,
        territoryIso2s: [
          'IT', 'FR', 'ES', 'PT', 'BE', 'LU', 'CH', 'AT', 'HR', 'SI', 'BA', 'RS', 'ME', 'MK', 'AL', 'XK',
          'HU', 'GR', 'TR', 'CY', 'SY', 'IL', 'PS', 'JO', 'LB', 'DZ', 'TN', 'MA', 'LY', 'RO', 'BG',
        ],
        startingTreasury: 860,
        startingManpower: 460,
        startingTech: 3,
        troopsPerTerritory: 11,
        economyBoost: 1,
        aiPersonality: 'expansionist',
      },
      {
        id: 'ROME_EGY',
        name: 'Client Kingdom of Egypt',
        color: '#e11d48',
        flag: { kind: 'niemela', id: 'EG_1867', name: 'Egypt (Ancient/Imperial)' },
        government: 'kingdom',
        motto: 'Granary of the Mediterranean',
        traits: ['golden_treasury'],
        capitalLonLat: [31.2, 30.0],
        territoryIso2s: ['EG'],
        startingTreasury: 260,
        startingManpower: 160,
        startingTech: 2,
        troopsPerTerritory: 13,
        overlordId: 'ROME',
        tributeRate: 0.25,
        loyalty: 78,
        vassalStance: 'supportive',
        aiPersonality: 'mercantile',
      },
      {
        id: 'PARTHIA',
        name: 'Parthian Empire',
        color: '#7c3aed',
        flag: { kind: 'niemela', id: 'safavid-empire', name: 'Persian Imperial Standard' },
        government: 'empire',
        motto: 'King of Kings',
        traits: ['iron_discipline', 'fortress_mentality'],
        capitalLonLat: [51.4, 35.7],
        territoryIso2s: ['IR', 'IQ', 'TM', 'AF', 'AZ', 'AM'],
        startingTreasury: 560,
        startingManpower: 340,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'expansionist',
      },
      {
        id: 'HAN',
        name: 'Han Dynasty',
        color: '#d97706',
        flag: { kind: 'niemela', id: 'qing_1889', name: 'Imperial Dragon Banner' },
        government: 'empire',
        motto: 'Under Heaven, One Realm',
        traits: ['golden_treasury', 'industrial_engine'],
        capitalLonLat: [113.6, 34.7],
        territoryIso2s: ['CN', 'VN'],
        startingTreasury: 760,
        startingManpower: 460,
        startingTech: 3,
        troopsPerTerritory: 13,
        aiPersonality: 'balanced',
      },
      {
        id: 'GERMANIA',
        name: 'Germanic Confederation',
        color: '#475569',
        flag: { kind: 'niemela', id: 'holy-roman-empire_1433', name: 'Germanic War Banner' },
        government: 'confederation',
        motto: 'Unconquered Tribes',
        traits: ['iron_discipline', 'blitz_logistics'],
        capitalLonLat: [9.7, 52.4],
        territoryIso2s: ['DE', 'NL', 'DK', 'PL', 'CZ'],
        startingTreasury: 410,
        startingManpower: 320,
        startingTech: 2,
        troopsPerTerritory: 12,
        aiPersonality: 'expansionist',
      },
      {
        id: 'KUSHAN',
        name: 'Kushan Empire',
        color: '#ea580c',
        flag: { kind: 'niemela', id: 'maratha-empire', name: 'Indic Banner' },
        government: 'kingdom',
        motto: 'Crossroads of Silk & Gold',
        traits: ['golden_treasury', 'diplomatic_corps'],
        capitalLonLat: [74.3, 31.5],
        provinceFilter: (t) => t.countryIso2 === 'IN' && t.lat >= 23,
        territoryIso2s: ['PK', 'UZ', 'TJ'],
        startingTreasury: 520,
        startingManpower: 350,
        startingTech: 2,
        troopsPerTerritory: 12,
        aiPersonality: 'mercantile',
      },
      {
        id: 'AKSUM',
        name: 'Kingdom of Aksum',
        color: '#059669',
        flag: { kind: 'niemela', id: 'ET_1974', name: 'Imperial Ethiopia' },
        government: 'kingdom',
        motto: 'Red Sea Hegemon',
        traits: ['maritime_hegemony'],
        capitalLonLat: [38.7, 14.1],
        territoryIso2s: ['ET', 'ER', 'DJ', 'SO'],
        startingTreasury: 320,
        startingManpower: 220,
        startingTech: 2,
        troopsPerTerritory: 13,
        aiPersonality: 'mercantile',
      },
      ...CLASSICAL_117_EXTRA_NATIONS,
    ],
  },

  {
    id: 'shattered-world',
    title: 'Shattered World (1,100 Provinces)',
    era: 'Sandbox — Every Province Independent',
    startYear: 2026,
    monthsPerTurn: 3,
    subtitle: 'All 1,100 provinces start independent with regional flags',
    description:
      'Every province on Earth — Bavaria, Texas, California, Catalonia, Sicily, Tuscany, Mazovia, Quebec, and 1,090+ more — starts as an equalized sovereign realm with its real niemela/flags banner.',
    featuredNationIds: ['DE_BY', 'US_TX', 'US_CA', 'ES_CT', 'CA_QC', 'IT_SIC', 'FR_BRE', 'PL_MZ', 'BR_SP', 'GB_SCT_H'],
    isShattered: true,
    nations: [],
  },
];

export function deriveVassalColor(overlordHex: string, index: number): string {
  const clean = overlordHex.replace('#', '');
  if (clean.length !== 6) return overlordHex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const factor = 0.28 + (index % 3) * 0.14;
  const nr = Math.round(r + (255 - r) * factor);
  const ng = Math.round(g + (255 - g) * factor);
  const nb = Math.round(b + (255 - b) * factor);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

function colorFromSeed(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) * 31 + ((hash << 5) - hash);
  }
  return NATION_COLOR_PALETTE[Math.abs(hash) % NATION_COLOR_PALETTE.length];
}

function findClosestProvinceId(ownedIds: string[], lon: number, lat: number): string {
  let best = ownedIds[0];
  let bestD = Infinity;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  for (const pid of ownedIds) {
    const p = WORLD_MAP.byId[pid];
    if (!p) continue;
    const dx = (p.lon - lon) * cosLat;
    const dy = p.lat - lat;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = pid;
    }
  }
  return best;
}

export interface InstantiateScenarioOptions {
  unclaimedRest?: boolean;
}

export function instantiateScenario(
  scenario: ScenarioDef,
  playerNationId: string,
  customOverrides?: Record<string, NationCustomizationPatch>,
  difficulty: DifficultyLevel = 'balanced',
  options?: InstantiateScenarioOptions
): GameState {
  const territories: Record<string, TerritoryState> = {};
  const nations: Record<string, Nation> = {};
  const assignedProvinceIds = new Set<string>();
  const nationOwnedMap: Record<string, string[]> = {};

  // Pass 1: Explicit sub-national provinceIds & provinceFilter predicates
  for (const tpl of scenario.nations) {
    nationOwnedMap[tpl.id] = [];
    for (const pid of tpl.provinceIds ?? []) {
      if (WORLD_MAP.byId[pid] && !assignedProvinceIds.has(pid)) {
        assignedProvinceIds.add(pid);
        nationOwnedMap[tpl.id].push(pid);
      }
    }
    if (tpl.provinceFilter) {
      for (const p of WORLD_MAP.territories) {
        if (!assignedProvinceIds.has(p.id) && tpl.provinceFilter(p)) {
          assignedProvinceIds.add(p.id);
          nationOwnedMap[tpl.id].push(p.id);
        }
      }
    }
  }

  // Pass 2: Country-level territoryIso2s claims on remaining unclaimed provinces
  for (const tpl of scenario.nations) {
    for (const iso2 of tpl.territoryIso2s ?? []) {
      const provs = WORLD_MAP.byCountryIso2[iso2] ?? [];
      for (const p of provs) {
        if (!assignedProvinceIds.has(p.id)) {
          assignedProvinceIds.add(p.id);
          nationOwnedMap[tpl.id].push(p.id);
        }
      }
    }
  }

  for (const tpl of scenario.nations) {
    const ownedIds = nationOwnedMap[tpl.id] ?? [];
    if (ownedIds.length === 0) continue;

    let capitalId = ownedIds[0];
    if (tpl.capitalProvinceId && ownedIds.includes(tpl.capitalProvinceId)) {
      capitalId = tpl.capitalProvinceId;
    } else if (tpl.capitalLonLat) {
      capitalId = findClosestProvinceId(ownedIds, tpl.capitalLonLat[0], tpl.capitalLonLat[1]);
    } else if (tpl.capitalIso2) {
      const capCand = ownedIds.find((pid) => WORLD_MAP.byId[pid]?.countryIso2 === tpl.capitalIso2);
      if (capCand) capitalId = capCand;
    }

    const nation: Nation = {
      id: tpl.id,
      name: tpl.name,
      color: tpl.color,
      flag: tpl.flag,
      government: tpl.government,
      motto: tpl.motto,
      traits: tpl.traits ?? [],
      capitalId,
      treasury: tpl.startingTreasury ?? 300,
      manpower: tpl.startingManpower ?? 180,
      techLevel: tpl.startingTech ?? 1,
      stability: 85,
      isPlayer: tpl.id === playerNationId,
      isEliminated: false,
      overlordId: tpl.overlordId ?? null,
      tributeRate: tpl.tributeRate ?? 0.25,
      loyalty: tpl.loyalty ?? 75,
      vassalStance: tpl.vassalStance ?? 'supportive',
      syncColorWithOverlord: Boolean(tpl.overlordId),
      allies: [...(tpl.allies ?? [])],
      atWarWith: [...(tpl.atWarWith ?? [])],
      truces: {},
      tradePacts: [],
      relations: {},
      aiPersonality: tpl.aiPersonality ?? 'balanced',
    };

    nations[nation.id] = nation;
    const baseTroops = tpl.troopsPerTerritory ?? 12;
    for (const pid of ownedIds) {
      const staticT = WORLD_MAP.byId[pid];
      territories[pid] = {
        id: pid,
        ownerId: nation.id,
        troops: pid === capitalId ? Math.round(baseTroops * 1.8) : baseTroops,
        economy: Math.min(20, Math.max(1, staticT.baseEconomy + (tpl.economyBoost ?? 0))),
        barracks: pid === capitalId ? 1 : 0,
        fortLevel: pid === capitalId ? 1 : 0,
      };
    }
  }

  // Pass 3: Unassigned provinces
  const useUnclaimedRest = options?.unclaimedRest ?? Boolean(scenario.defaultUnclaimedRest);
  if (scenario.isShattered) {
    for (const p of WORLD_MAP.territories) {
      if (assignedProvinceIds.has(p.id)) continue;
      const flagKey =
        p.regionFlagId && CURATED_FLAG_MAP[p.regionFlagId]
          ? p.regionFlagId
          : CURATED_FLAG_MAP[p.countryIso2]
            ? p.countryIso2
            : 'UN';
      const flagMeta = CURATED_FLAG_MAP[flagKey];
      const nation: Nation = {
        id: p.id,
        name: p.name,
        color: colorFromSeed(p.id),
        flag: { kind: 'niemela', id: flagKey, name: flagMeta?.name ?? p.name, rev: flagMeta?.rev },
        government: 'republic',
        motto: `Free Realm of ${p.name}`,
        traits: [],
        capitalId: p.id,
        treasury: 220,
        manpower: 130,
        techLevel: 1,
        stability: 85,
        isPlayer: p.id === playerNationId,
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
        relations: {},
        aiPersonality: 'balanced',
      };
      nations[nation.id] = nation;
      territories[p.id] = {
        id: p.id,
        ownerId: nation.id,
        troops: 20,
        economy: 6,
        barracks: 1,
        fortLevel: 0,
      };
    }
  } else if (useUnclaimedRest) {
    for (const p of WORLD_MAP.territories) {
      if (assignedProvinceIds.has(p.id)) continue;
      territories[p.id] = {
        id: p.id,
        ownerId: null,
        troops: 0,
        economy: Math.max(1, Math.round(p.baseEconomy * 0.7)),
        barracks: 0,
        fortLevel: 0,
      };
    }
  } else {
    const byIso2Remaining: Record<string, TerritoryStatic[]> = {};
    for (const p of WORLD_MAP.territories) {
      if (assignedProvinceIds.has(p.id)) continue;
      if (!byIso2Remaining[p.countryIso2]) byIso2Remaining[p.countryIso2] = [];
      byIso2Remaining[p.countryIso2].push(p);
    }

    for (const [iso2, provs] of Object.entries(byIso2Remaining)) {
      let nationId = iso2;
      if (nations[nationId]) nationId = `${iso2}_M`;
      const primary = provs.slice().sort((a, b) => b.baseEconomy - a.baseEconomy)[0];
      const flagMeta = CURATED_FLAG_MAP[iso2];
      const flagId = flagMeta ? iso2 : 'UN';

      const nation: Nation = {
        id: nationId,
        name: primary.countryName,
        color: colorFromSeed(nationId),
        flag: { kind: 'niemela', id: flagId, name: flagMeta?.name ?? primary.countryName, rev: flagMeta?.rev },
        government: 'kingdom',
        motto: `Sovereign State of ${primary.countryName}`,
        traits: [],
        capitalId: primary.id,
        treasury: 180 + provs.length * 24,
        manpower: 100 + provs.length * 16,
        techLevel: 1,
        stability: 82,
        isPlayer: nationId === playerNationId,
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
        relations: {},
        aiPersonality: 'balanced',
      };
      nations[nation.id] = nation;

      for (const p of provs) {
        territories[p.id] = {
          id: p.id,
          ownerId: nation.id,
          troops: p.id === primary.id ? 20 : 10,
          economy: p.baseEconomy,
          barracks: p.id === primary.id ? 1 : 0,
          fortLevel: 0,
        };
      }
    }
  }

  let finalPlayerId = playerNationId;
  if (!nations[finalPlayerId]) {
    finalPlayerId = Object.keys(nations)[0];
  }
  for (const n of Object.values(nations)) {
    n.isPlayer = n.id === finalPlayerId;
  }

  for (const n of Object.values(nations)) {
    n.allies = n.allies.filter((id) => Boolean(nations[id]) && id !== n.id);
    for (const allyId of n.allies) {
      if (!nations[allyId].allies.includes(n.id)) nations[allyId].allies.push(n.id);
    }
    n.atWarWith = n.atWarWith.filter((id) => Boolean(nations[id]) && id !== n.id);
    for (const enemyId of n.atWarWith) {
      if (!nations[enemyId].atWarWith.includes(n.id)) nations[enemyId].atWarWith.push(n.id);
    }
  }

  if (difficulty === 'relaxed') {
    const p = nations[finalPlayerId];
    p.treasury = Math.round(p.treasury * 1.35);
    p.manpower = Math.round(p.manpower * 1.35);
  } else if (difficulty === 'hard') {
    for (const n of Object.values(nations)) {
      if (!n.isPlayer) {
        n.treasury = Math.round(n.treasury * 1.25);
        n.manpower = Math.round(n.manpower * 1.25);
      }
    }
  }

  const vassalCounts: Record<string, number> = {};
  for (const n of Object.values(nations)) {
    if (n.overlordId && nations[n.overlordId] && n.syncColorWithOverlord) {
      const idx = vassalCounts[n.overlordId] ?? 0;
      vassalCounts[n.overlordId] = idx + 1;
      n.color = deriveVassalColor(nations[n.overlordId].color, idx);
    }
  }

  if (customOverrides) {
    for (const [nid, patch] of Object.entries(customOverrides)) {
      if (nations[nid]) {
        nations[nid] = {
          ...nations[nid],
          ...patch,
          traits: patch.traits ? patch.traits.slice(0, 2) : nations[nid].traits,
        };
      }
    }
  }

  for (const na of Object.values(nations)) {
    for (const ally of na.allies) na.relations[ally] = 75;
    for (const enemy of na.atWarWith) na.relations[enemy] = -80;
    if (na.overlordId) na.relations[na.overlordId] = 45;
  }

  // Initialize Sea Zones & seed starting fleets for coastal nations
  const seaZones: Record<string, Record<string, NavalStack>> = {};
  for (const sz of WORLD_MAP.seaZones) {
    seaZones[sz.id] = {};
  }

  const ownedByNation = new Map<string, string[]>();
  for (const [tid, ts] of Object.entries(territories)) {
    if (!ts.ownerId) continue;
    let list = ownedByNation.get(ts.ownerId);
    if (!list) {
      list = [];
      ownedByNation.set(ts.ownerId, list);
    }
    list.push(tid);
  }

  for (const nation of Object.values(nations)) {
    const ownedIds = ownedByNation.get(nation.id) ?? [];
    if (ownedIds.length === 0) continue;

    // Pick capital if coastal, otherwise highest-economy coastal province
    let bestPort: string | null = null;
    if (nation.capitalId && (WORLD_MAP.byId[nation.capitalId]?.adjacentSeaZones.length ?? 0) > 0) {
      bestPort = nation.capitalId;
    } else {
      let bestEcon = -1;
      for (const tid of ownedIds) {
        const st = WORLD_MAP.byId[tid];
        if (st && st.adjacentSeaZones.length > 0 && st.baseEconomy > bestEcon) {
          bestEcon = st.baseEconomy;
          bestPort = tid;
        }
      }
    }
    if (!bestPort) continue;

    const portStatic = WORLD_MAP.byId[bestPort];
    const szId = portStatic?.adjacentSeaZones[0];
    if (!szId || !seaZones[szId]) continue;

    if (scenario.isShattered) {
      if (portStatic.baseEconomy >= 6) {
        seaZones[szId][nation.id] = { ships: 1, embarkedTroops: 0 };
      }
      continue;
    }

    const isMaritime = nation.traits.includes('maritime_hegemony');
    let ships = 1;
    if (ownedIds.length >= 15) ships = isMaritime ? 8 : 6;
    else if (ownedIds.length >= 5) ships = isMaritime ? 5 : 3;
    else ships = isMaritime ? 3 : 1;

    seaZones[szId][nation.id] = { ships, embarkedTroops: 0 };
  }

  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    turn: 1,
    startYear: scenario.startYear,
    monthsPerTurn: scenario.monthsPerTurn,
    difficulty,
    playerNationId: finalPlayerId,
    territories,
    nations,
    pendingOrders: [],
    lastTurnBattles: [],
    seaZones,
    pendingNavalOrders: [],
    lastTurnNavalBattles: [],
    events: [
      {
        id: 'init-1',
        turn: 1,
        kind: 'system',
        text: `Campaign begun in ${scenario.title} as ${nations[finalPlayerId].name}.`,
        nationIds: [finalPlayerId],
        focusTerritoryId: nations[finalPlayerId].capitalId ?? undefined,
      },
    ],
    victoryAchieved: false,
    sandboxContinued: false,
  };
}

export function getScenarioPreviewNations(scenario: ScenarioDef): ScenarioNationTemplate[] {
  return scenario.nations;
}
