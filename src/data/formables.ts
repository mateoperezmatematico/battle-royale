import type { FlagSpec, GameState, GovernmentId } from '../types/game';
import { WORLD_MAP } from './worldMap';

export interface FormableNationDef {
  id: string;
  name: string;
  color: string;
  flag: FlagSpec;
  government: GovernmentId;
  motto: string;
  requiredIso2s?: string[];
  requiredContinent?: string;
  minProvinces?: number;
  ratio: number;
  bonusTreasury: number;
  bonusStability: number;
  description: string;
}

export const FORMABLE_NATIONS: FormableNationDef[] = [
  {
    id: 'gran_colombia',
    name: 'Gran Colombia',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'gran-colombia', name: 'Gran Colombia (1821–1831)' },
    government: 'federation',
    motto: 'Libertad y Orden',
    requiredIso2s: ['CO', 'VE', 'EC', 'PA'],
    ratio: 0.75,
    bonusTreasury: 300,
    bonusStability: 18,
    description: 'Reunite Bolívar’s northern Andean republic across Colombia, Venezuela, Ecuador, and Panama.',
  },
  {
    id: 'scandinavia',
    name: 'Nordic Union',
    color: '#0ea5e9',
    flag: { kind: 'niemela', id: 'nordic', name: 'Nordic Council' },
    government: 'federation',
    motto: 'United of the North',
    requiredIso2s: ['SE', 'NO', 'DK', 'FI'],
    ratio: 0.75,
    bonusTreasury: 320,
    bonusStability: 20,
    description: 'Bind Sweden, Norway, Denmark, and Finland under a single northern crown.',
  },
  {
    id: 'iberian_union',
    name: 'Iberian Union',
    color: '#dc2626',
    flag: {
      kind: 'custom',
      name: 'Iberian Union',
      config: {
        layout: 'quartered',
        primaryColor: '#b91c1c',
        secondaryColor: '#1d4ed8',
        tertiaryColor: '#facc15',
        emblem: 'crown',
        emblemColor: '#fde047',
        emblemScale: 1.05,
      },
    },
    government: 'kingdom',
    motto: 'Plus Ultra et Terra',
    requiredIso2s: ['ES', 'PT'],
    ratio: 0.8,
    bonusTreasury: 280,
    bonusStability: 15,
    description: 'Merge Spain and Portugal into a restored Atlantic powerhouse.',
  },
  {
    id: 'austria_hungary',
    name: 'Austro-Hungarian Empire',
    color: '#d97706',
    flag: { kind: 'niemela', id: 'austro-hungary', name: 'Austria-Hungary (1869–1918)' },
    government: 'empire',
    motto: 'Indivisibiliter ac Inseparabiliter',
    requiredIso2s: ['AT', 'HU', 'CZ', 'SK', 'HR'],
    ratio: 0.7,
    bonusTreasury: 360,
    bonusStability: 18,
    description: 'Restore the Dual Monarchy across the Danube basin.',
  },
  {
    id: 'greater_germany',
    name: 'Greater German Reich',
    color: '#475569',
    flag: { kind: 'niemela', id: 'DE_1918', name: 'Germany (1867–1918)' },
    government: 'empire',
    motto: 'Ein Reich, Eine Krone',
    requiredIso2s: ['DE', 'AT'],
    ratio: 0.8,
    bonusTreasury: 350,
    bonusStability: 16,
    description: 'Complete the Grossdeutschland unification of Germany and Austria.',
  },
  {
    id: 'byzantium',
    name: 'Byzantine Empire',
    color: '#7e22ce',
    flag: { kind: 'niemela', id: 'byzantine', name: 'Byzantine Empire' },
    government: 'empire',
    motto: 'Basileus Basileon',
    requiredIso2s: ['GR', 'TR', 'BG'],
    ratio: 0.65,
    bonusTreasury: 420,
    bonusStability: 22,
    description: 'Reclaim Constantinople, Greece, Anatolia, and the Balkans for the Purple.',
  },
  {
    id: 'roman_empire',
    name: 'Roman Empire',
    color: '#991b1b',
    flag: {
      kind: 'custom',
      name: 'Roman Empire (SPQR)',
      config: {
        layout: 'bordered',
        primaryColor: '#7f1d1d',
        secondaryColor: '#f59e0b',
        tertiaryColor: '#f59e0b',
        emblem: 'eagle',
        emblemColor: '#fbbf24',
        emblemScale: 1.15,
      },
    },
    government: 'empire',
    motto: 'Senatus Populusque Romanus',
    requiredIso2s: ['IT', 'FR', 'ES', 'GR', 'TR', 'EG'],
    ratio: 0.55,
    bonusTreasury: 650,
    bonusStability: 28,
    description: 'Re-establish Mare Nostrum and proclaim the eternal Roman Empire.',
  },
  {
    id: 'polish_lithuanian',
    name: 'Polish–Lithuanian Commonwealth',
    color: '#e11d48',
    flag: { kind: 'niemela', id: 'polish-lithuanian-commonwealth', name: 'Polish–Lithuanian Commonwealth' },
    government: 'federation',
    motto: 'Si Deus Nobiscum',
    requiredIso2s: ['PL', 'LT', 'BY'],
    ratio: 0.75,
    bonusTreasury: 340,
    bonusStability: 18,
    description: 'Revive the Commonwealth of Two Nations between the Baltic and Black Seas.',
  },
  {
    id: 'benelux',
    name: 'United Benelux',
    color: '#f97316',
    flag: { kind: 'niemela', id: 'benelux', name: 'Benelux' },
    government: 'federation',
    motto: 'Unity in Trade',
    requiredIso2s: ['NL', 'BE', 'LU'],
    ratio: 0.8,
    bonusTreasury: 260,
    bonusStability: 15,
    description: 'Consolidate the Low Countries into a prosperous mercantile federation.',
  },
  {
    id: 'yugoslavia',
    name: 'Yugoslav Federation',
    color: '#2563eb',
    flag: { kind: 'niemela', id: 'YUCS_1941', name: 'Yugoslavia (1918–1941)' },
    government: 'federation',
    motto: 'Brotherhood and Unity',
    requiredIso2s: ['RS', 'HR', 'BA', 'SI', 'ME', 'MK'],
    ratio: 0.7,
    bonusTreasury: 300,
    bonusStability: 16,
    description: 'Unite the South Slavic lands from Slovenia to Macedonia.',
  },
  {
    id: 'ottoman_revival',
    name: 'Sublime Ottoman State',
    color: '#059669',
    flag: { kind: 'niemela', id: 'ottoman', name: 'Ottoman Empire (1844–1922)' },
    government: 'caliphate',
    motto: 'Devlet-i Ebed-Müddet',
    requiredIso2s: ['TR', 'SY', 'IQ', 'JO'],
    ratio: 0.75,
    bonusTreasury: 380,
    bonusStability: 18,
    description: 'Reassert sovereignty over Anatolia, Syria, Mesopotamia, and the Levant.',
  },
  {
    id: 'arab_caliphate',
    name: 'United Arab Federation',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'arab-federation', name: 'Arab Federation' },
    government: 'federation',
    motto: 'One Nation, Eternal Mission',
    requiredIso2s: ['SA', 'EG', 'SY', 'IQ', 'JO'],
    ratio: 0.65,
    bonusTreasury: 420,
    bonusStability: 20,
    description: 'Forge a pan-Arab superpower spanning the Nile, Arabia, and the Fertile Crescent.',
  },
  {
    id: 'united_china',
    name: 'Celestial Empire of China',
    color: '#ca8a04',
    flag: { kind: 'niemela', id: 'qing', name: 'Qing Dynasty (Yellow Dragon)' },
    government: 'empire',
    motto: 'All Under Heaven',
    requiredIso2s: ['CN'],
    ratio: 0.8,
    bonusTreasury: 500,
    bonusStability: 22,
    description: 'Unify the Middle Kingdom under a single imperial mandate.',
  },
  {
    id: 'east_african_federation',
    name: 'East African Federation',
    color: '#10b981',
    flag: { kind: 'niemela', id: 'east-african-community_1977', name: 'East African Community' },
    government: 'federation',
    motto: 'One People, One Destiny',
    requiredIso2s: ['KE', 'TZ', 'UG', 'RW', 'BI'],
    ratio: 0.75,
    bonusTreasury: 280,
    bonusStability: 18,
    description: 'Unite the Great Lakes and Swahili coast into one African federation.',
  },
  {
    id: 'european_federation',
    name: 'European Federation',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'council-of-europe', name: 'Council of Europe' },
    government: 'federation',
    motto: 'In Varietate Concordia',
    requiredContinent: 'Europe',
    minProvinces: 85,
    ratio: 1,
    bonusTreasury: 750,
    bonusStability: 25,
    description: 'Hold at least 85 European provinces to proclaim a unified continental federation.',
  },
  {
    id: 'north_american_union',
    name: 'North American Union',
    color: '#3b82f6',
    flag: {
      kind: 'custom',
      name: 'North American Union',
      config: {
        layout: 'horizontal-tricolor',
        primaryColor: '#1d4ed8',
        secondaryColor: '#f8fafc',
        tertiaryColor: '#dc2626',
        emblem: 'stars-arc',
        emblemColor: '#fbbf24',
        emblemScale: 1.0,
      },
    },
    government: 'federation',
    motto: 'E Pluribus Continens',
    requiredIso2s: ['US', 'CA', 'MX'],
    ratio: 0.65,
    bonusTreasury: 600,
    bonusStability: 22,
    description: 'Unite the United States, Canada, and Mexico across the entire continent.',
  },
];

export interface FormableProgress {
  ownedCount: number;
  totalCount: number;
  neededCount: number;
  eligible: boolean;
  alreadyFormed: boolean;
}

export function getFormableProgress(
  state: GameState,
  nationId: string,
  def: FormableNationDef
): FormableProgress {
  const nation = state.nations[nationId];
  const alreadyFormed = Boolean(nation?.formedIds?.includes(def.id));
  if (!nation || nation.isEliminated) {
    return { ownedCount: 0, totalCount: 1, neededCount: 1, eligible: false, alreadyFormed };
  }

  let ownedCount = 0;
  let totalCount = 0;

  if (def.requiredContinent && def.minProvinces) {
    totalCount = def.minProvinces;
    for (const st of WORLD_MAP.territories) {
      if (st.continent !== def.requiredContinent) continue;
      if (state.territories[st.id]?.ownerId === nationId) ownedCount++;
    }
    const neededCount = def.minProvinces;
    return {
      ownedCount,
      totalCount,
      neededCount,
      eligible: !alreadyFormed && ownedCount >= neededCount,
      alreadyFormed,
    };
  }

  const isoSet = new Set(def.requiredIso2s ?? []);
  for (const st of WORLD_MAP.territories) {
    if (!isoSet.has(st.countryIso2)) continue;
    totalCount++;
    if (state.territories[st.id]?.ownerId === nationId) ownedCount++;
  }

  totalCount = Math.max(1, totalCount);
  const neededCount = Math.max(1, Math.ceil(totalCount * def.ratio));
  return {
    ownedCount,
    totalCount,
    neededCount,
    eligible: !alreadyFormed && ownedCount >= neededCount,
    alreadyFormed,
  };
}
