import type { GovernmentId, TraitId } from '../types/game';

export interface GovernmentDef {
  id: GovernmentId;
  name: string;
  tagline: string;
  attackMod: number;
  defenseMod: number;
  incomeMod: number;
  manpowerMod: number;
  vassalLoyaltyBonus: number;
  vassalTributeBonus: number;
  techCostMod: number;
}

export const GOVERNMENTS: Record<GovernmentId, GovernmentDef> = {
  empire: {
    id: 'empire',
    name: 'Sovereign Empire',
    tagline: 'Imperial projection & vast subject tribute',
    attackMod: 0.1,
    defenseMod: 0.05,
    incomeMod: 0.05,
    manpowerMod: 0.1,
    vassalLoyaltyBonus: 4,
    vassalTributeBonus: 0.12,
    techCostMod: 1.0,
  },
  republic: {
    id: 'republic',
    name: 'Constitutional Republic',
    tagline: 'High civic prosperity & rapid research',
    attackMod: 0,
    defenseMod: 0.05,
    incomeMod: 0.18,
    manpowerMod: 0.05,
    vassalLoyaltyBonus: 6,
    vassalTributeBonus: 0,
    techCostMod: 0.85,
  },
  kingdom: {
    id: 'kingdom',
    name: 'Royal Kingdom',
    tagline: 'Dynastic legitimacy & loyal feudatories',
    attackMod: 0.05,
    defenseMod: 0.1,
    incomeMod: 0.08,
    manpowerMod: 0.08,
    vassalLoyaltyBonus: 8,
    vassalTributeBonus: 0.05,
    techCostMod: 1.0,
  },
  federation: {
    id: 'federation',
    name: 'Federal Union',
    tagline: 'Cohesive autonomous states & strong defense',
    attackMod: 0,
    defenseMod: 0.12,
    incomeMod: 0.14,
    manpowerMod: 0.1,
    vassalLoyaltyBonus: 10,
    vassalTributeBonus: 0,
    techCostMod: 0.9,
  },
  grand_duchy: {
    id: 'grand_duchy',
    name: 'Grand Duchy',
    tagline: 'Fortified borders & disciplined regiments',
    attackMod: 0.04,
    defenseMod: 0.16,
    incomeMod: 0.06,
    manpowerMod: 0.05,
    vassalLoyaltyBonus: 4,
    vassalTributeBonus: 0.04,
    techCostMod: 0.95,
  },
  peoples_republic: {
    id: 'peoples_republic',
    name: "People's Vanguard",
    tagline: 'Mass mobilization & industrial quotas',
    attackMod: 0.08,
    defenseMod: 0.06,
    incomeMod: 0.02,
    manpowerMod: 0.28,
    vassalLoyaltyBonus: -2,
    vassalTributeBonus: 0.1,
    techCostMod: 0.95,
  },
  trade_league: {
    id: 'trade_league',
    name: 'Maritime League',
    tagline: 'Mercantile wealth & low-cost fleets',
    attackMod: 0,
    defenseMod: 0.04,
    incomeMod: 0.28,
    manpowerMod: -0.05,
    vassalLoyaltyBonus: 5,
    vassalTributeBonus: 0.08,
    techCostMod: 0.88,
  },
  shogunate: {
    id: 'shogunate',
    name: 'Martial Shogunate',
    tagline: 'Relentless shock offensives & warrior ethos',
    attackMod: 0.18,
    defenseMod: 0.08,
    incomeMod: -0.02,
    manpowerMod: 0.14,
    vassalLoyaltyBonus: 2,
    vassalTributeBonus: 0.08,
    techCostMod: 1.05,
  },
  caliphate: {
    id: 'caliphate',
    name: 'Imperial Caliphate',
    tagline: 'Zealous levies & unifying tribute network',
    attackMod: 0.08,
    defenseMod: 0.08,
    incomeMod: 0.06,
    manpowerMod: 0.16,
    vassalLoyaltyBonus: 6,
    vassalTributeBonus: 0.08,
    techCostMod: 1.0,
  },
  confederation: {
    id: 'confederation',
    name: 'Sovereign League',
    tagline: 'Decentralized autonomy & high subject loyalty',
    attackMod: 0.02,
    defenseMod: 0.1,
    incomeMod: 0.1,
    manpowerMod: 0.06,
    vassalLoyaltyBonus: 14,
    vassalTributeBonus: -0.04,
    techCostMod: 0.95,
  },
};

export interface TraitDef {
  id: TraitId;
  name: string;
  description: string;
  badge: string;
}

export const TRAITS: Record<TraitId, TraitDef> = {
  iron_discipline: {
    id: 'iron_discipline',
    name: 'Iron Discipline',
    description: '+12% Combat Attack & -15% Army Upkeep',
    badge: 'Military',
  },
  master_of_puppets: {
    id: 'master_of_puppets',
    name: 'Master of Puppets',
    description: '+15 Vassal Loyalty & +25% Vassal Tribute',
    badge: 'Vassals',
  },
  maritime_hegemony: {
    id: 'maritime_hegemony',
    name: 'Maritime Hegemony',
    description: 'Negates Amphibious Sea-Crossing Penalty & +12% Income',
    badge: 'Naval',
  },
  golden_treasury: {
    id: 'golden_treasury',
    name: 'Golden Treasury',
    description: '+20% Tax Income & -15% Building Costs',
    badge: 'Economy',
  },
  fortress_mentality: {
    id: 'fortress_mentality',
    name: 'Bastion Doctrine',
    description: '+18% Territory Defense & Cheaper Forts',
    badge: 'Defense',
  },
  blitz_logistics: {
    id: 'blitz_logistics',
    name: 'Rapid Logistics',
    description: '+20% Manpower Recovery & Cheaper Recruitment',
    badge: 'Logistics',
  },
  diplomatic_corps: {
    id: 'diplomatic_corps',
    name: 'Grand Chancellery',
    description: 'Higher Peace/Vassal Acceptance & Faster Relation Decay',
    badge: 'Diplomacy',
  },
  industrial_engine: {
    id: 'industrial_engine',
    name: 'Industrial Engine',
    description: '-20% Tech Upgrade Cost & +12% Economy Growth',
    badge: 'Tech',
  },
};

export const NATION_COLOR_PALETTE: string[] = [
  '#2563eb', // Royal Blue
  '#dc2626', // Imperial Crimson
  '#059669', // Emerald
  '#d97706', // Sovereign Amber
  '#7c3aed', // Byzantine Purple
  '#0891b2', // Maritime Cyan
  '#be123c', // Burgundy Rose
  '#4f46e5', // Prussian Indigo
  '#65a30d', // Olive Verdant
  '#ea580c', // Orange Ochre
  '#0d9488', // Teal
  '#9333ea', // Violet
  '#ca8a04', // Gold
  '#475569', // Iron Slate
  '#db2777', // Magenta
  '#15803d', // Forest Green
];
