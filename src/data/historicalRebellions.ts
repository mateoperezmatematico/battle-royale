import type { FlagSpec, GameState, GovernmentId, Nation, TerritoryStatic } from '../types/game';
import { WORLD_MAP } from './worldMap';

export interface HistoricalRebellionDef {
  id: string;
  name: string;
  uprisingTitle: string;
  color: string;
  flag: FlagSpec;
  government: GovernmentId;
  motto: string;
  provinceIds?: string[];
  countryIso2s?: string[];
  provinceFilter?: (t: TerritoryStatic) => boolean;
  minYear?: number;
  maxYear?: number;
  excludeOwnerKeywords?: string[];
}

export const HISTORICAL_REBELLIONS: HistoricalRebellionDef[] = [
  // --- EUROPE ---
  {
    id: 'catalonia',
    name: 'Catalan Republic',
    uprisingTitle: 'Reapers’ Uprising',
    color: '#d97706',
    flag: { kind: 'niemela', id: 'ES-CT', name: 'Catalonia' },
    government: 'republic',
    motto: 'Visca la Terra Lliure',
    provinceIds: ['ES_CT', 'ES_IB', 'ES_VC'],
  },
  {
    id: 'basque',
    name: 'Basque Republic (Euskadi)',
    uprisingTitle: 'Basque Revolt',
    color: '#15803d',
    flag: { kind: 'niemela', id: 'ES-PV', name: 'Basque Country' },
    government: 'republic',
    motto: 'Gora Euskadi Askatuta',
    provinceIds: ['ES_PV', 'ES_NC'],
  },
  {
    id: 'scotland',
    name: 'Kingdom of Scotland',
    uprisingTitle: 'Jacobite Rising',
    color: '#2563eb',
    flag: { kind: 'niemela', id: 'GB-SCT', name: 'Scotland' },
    government: 'kingdom',
    motto: 'Nemo Me Impune Lacessit',
    provinceIds: ['GB_SCT_H', 'GB_SCT_L'],
  },
  {
    id: 'ireland',
    name: 'Irish Republic',
    uprisingTitle: 'Easter Rising',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'IE', name: 'Ireland' },
    government: 'republic',
    motto: 'Éire Go Brách',
    countryIso2s: ['IE'],
    provinceIds: ['GB_NIR'],
    excludeOwnerKeywords: ['ireland', 'irish'],
  },
  {
    id: 'wales',
    name: 'Principality of Wales',
    uprisingTitle: 'Glyndŵr Rising',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'GB-WLS', name: 'Wales' },
    government: 'kingdom',
    motto: 'Cymru Am Byth',
    provinceIds: ['GB_WLS'],
  },
  {
    id: 'bavaria',
    name: 'Kingdom of Bavaria',
    uprisingTitle: 'Bavarian Revolt',
    color: '#0284c7',
    flag: { kind: 'niemela', id: 'DE-BY', name: 'Bavaria' },
    government: 'kingdom',
    motto: 'In Treue Fest',
    provinceIds: ['DE_BY'],
  },
  {
    id: 'pomerania',
    name: 'Duchy of Pomerania',
    uprisingTitle: 'Pomeranian Revolt',
    color: '#0ea5e9',
    flag: { kind: 'niemela', id: 'duchy-of-pomerania', name: 'Duchy of Pomerania' },
    government: 'grand_duchy',
    motto: 'Deus Adiutor Noster',
    provinceIds: ['DE_VP', 'PL_ZP', 'PL_PM'],
  },
  {
    id: 'prussia',
    name: 'Kingdom of Prussia',
    uprisingTitle: 'Prussian Rising',
    color: '#334155',
    flag: { kind: 'niemela', id: 'prussia_1892', name: 'Kingdom of Prussia' },
    government: 'kingdom',
    motto: 'Suum Cuique',
    provinceIds: ['DE_BB', 'DE_ST', 'RU_KGD', 'PL_WN', 'PL_LB'],
    excludeOwnerKeywords: ['prussia'],
  },
  {
    id: 'hanover',
    name: 'Kingdom of Hanover',
    uprisingTitle: 'Hanoverian Restoration',
    color: '#ca8a04',
    flag: { kind: 'niemela', id: 'kingdom-of-hanover', name: 'Kingdom of Hanover' },
    government: 'kingdom',
    motto: 'Nunquam Retrorsum',
    provinceIds: ['DE_HAN'],
  },
  {
    id: 'oldenburg',
    name: 'Grand Duchy of Oldenburg',
    uprisingTitle: 'Oldenburg & Frisian Revolt',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'oldenburg', name: 'Grand Duchy of Oldenburg' },
    government: 'grand_duchy',
    motto: 'Ein Gott, Ein Recht, Eine Wahrheit',
    provinceIds: ['DE_OLD'],
  },
  {
    id: 'saxony',
    name: 'Kingdom of Saxony',
    uprisingTitle: 'Saxon Uprising',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'kingdom-of-saxony', name: 'Kingdom of Saxony' },
    government: 'kingdom',
    motto: 'Providentiae Memor',
    provinceIds: ['DE_SN'],
  },
  {
    id: 'wurttemberg',
    name: 'Kingdom of Württemberg',
    uprisingTitle: 'Swabian Revolt',
    color: '#b91c1c',
    flag: { kind: 'niemela', id: 'kingdom-of-wurttemberg', name: 'Kingdom of Württemberg' },
    government: 'kingdom',
    motto: 'Furchtlos und Treu',
    provinceIds: ['DE_WUR'],
  },
  {
    id: 'baden',
    name: 'Grand Duchy of Baden',
    uprisingTitle: 'Baden Revolution',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'grand-duchy-of-baden', name: 'Grand Duchy of Baden' },
    government: 'grand_duchy',
    motto: 'Für Gott, Vaterland und Freiheit',
    provinceIds: ['DE_BAD'],
  },
  {
    id: 'rhineland',
    name: 'Rhenish Republic',
    uprisingTitle: 'Rhineland Separatist Crisis',
    color: '#059669',
    flag: { kind: 'niemela', id: 'DE-RP', name: 'Rhineland' },
    government: 'republic',
    motto: 'Freiheit am Rhein',
    provinceIds: ['DE_RHI', 'DE_RHL'],
  },
  {
    id: 'westphalia',
    name: 'Kingdom of Westphalia',
    uprisingTitle: 'Westphalian Revolt',
    color: '#0369a1',
    flag: { kind: 'niemela', id: 'kingdom-of-westphalia', name: 'Kingdom of Westphalia' },
    government: 'kingdom',
    motto: 'Character und Redlichkeit',
    provinceIds: ['DE_WPH'],
  },
  {
    id: 'palatinate',
    name: 'Electoral Palatinate',
    uprisingTitle: 'Palatine Uprising',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'electoral-palatinate', name: 'Electoral Palatinate' },
    government: 'grand_duchy',
    motto: 'Pfalz am Rhein',
    provinceIds: ['DE_PFA'],
  },
  {
    id: 'hesse',
    name: 'Grand Duchy of Hesse',
    uprisingTitle: 'Hessian Revolt',
    color: '#ef4444',
    flag: { kind: 'niemela', id: 'landgraviate-of-hesse-darmstadt', name: 'Hesse-Darmstadt' },
    government: 'grand_duchy',
    motto: 'Gott, Ehre, Vaterland',
    provinceIds: ['DE_HE'],
  },
  {
    id: 'schleswig_holstein',
    name: 'Duchy of Schleswig-Holstein',
    uprisingTitle: 'Schleswig-Holstein Rising',
    color: '#2563eb',
    flag: { kind: 'niemela', id: 'DE-SH', name: 'Schleswig-Holstein' },
    government: 'grand_duchy',
    motto: 'Up ewig ungedeelt',
    provinceIds: ['DE_SH'],
  },
  {
    id: 'mecklenburg',
    name: 'Grand Duchy of Mecklenburg',
    uprisingTitle: 'Mecklenburg Revolt',
    color: '#1e40af',
    flag: { kind: 'niemela', id: 'grand-duchy-of-mecklenburg-strelitz', name: 'Mecklenburg-Strelitz' },
    government: 'grand_duchy',
    motto: 'Avito Viret Honore',
    provinceIds: ['DE_MV'],
  },
  {
    id: 'thuringia',
    name: 'Free State of Thuringia',
    uprisingTitle: 'Thuringian Rising',
    color: '#b45309',
    flag: { kind: 'niemela', id: 'DE-TH', name: 'Thuringia' },
    government: 'republic',
    motto: 'Grünes Herz Deutschlands',
    provinceIds: ['DE_TH'],
  },
  {
    id: 'silesia',
    name: 'Republic of Silesia',
    uprisingTitle: 'Silesian Uprisings',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'silesia', name: 'Silesia' },
    government: 'republic',
    motto: 'Freiheit für Schlesien',
    provinceIds: ['PL_DS', 'PL_OP', 'PL_SL'],
  },
  {
    id: 'corsica',
    name: 'Corsican Republic',
    uprisingTitle: 'Corsican Insurrection',
    color: '#475569',
    flag: { kind: 'niemela', id: 'FR-20R', name: 'Corsica' },
    government: 'republic',
    motto: 'Paoli e Libertà',
    provinceIds: ['FR_COR'],
  },
  {
    id: 'brittany',
    name: 'Duchy of Brittany',
    uprisingTitle: 'Breton Revolt',
    color: '#334155',
    flag: { kind: 'niemela', id: 'FR-BRE', name: 'Brittany' },
    government: 'grand_duchy',
    motto: 'Kentoc’h Mervel eget bezañ Saotret',
    provinceIds: ['FR_BRE'],
  },
  {
    id: 'venice',
    name: 'Republic of San Marco',
    uprisingTitle: 'Venetian Uprising',
    color: '#b91c1c',
    flag: { kind: 'niemela', id: 'republic-of-venice', name: 'Republic of Venice' },
    government: 'trade_league',
    motto: 'Pax Tibi Marce',
    provinceIds: ['IT_VEN', 'IT_FVG'],
  },
  {
    id: 'two_sicilies',
    name: 'Kingdom of Two Sicilies',
    uprisingTitle: 'Southern Insurrection',
    color: '#ca8a04',
    flag: { kind: 'niemela', id: 'two-sicilies', name: 'Kingdom of the Two Sicilies' },
    government: 'kingdom',
    motto: 'Regnum Utriusque Siciliae',
    provinceIds: ['IT_SIC', 'IT_CAM', 'IT_CAL', 'IT_PUG', 'IT_BAS'],
  },
  {
    id: 'sardinia',
    name: 'Republic of Sardinia',
    uprisingTitle: 'Sardinian Revolt',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'IT-88', name: 'Sardinia' },
    government: 'republic',
    motto: 'Fortza Paris',
    provinceIds: ['IT_SAR'],
  },
  {
    id: 'papal_states',
    name: 'Papal States',
    uprisingTitle: 'Roman Restoration',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'papal-states_1870', name: 'Papal States' },
    government: 'kingdom',
    motto: 'Status Pontificius',
    provinceIds: ['IT_LAZ', 'IT_UMB', 'IT_MAR'],
    excludeOwnerKeywords: ['papal', 'vatican'],
  },
  {
    id: 'bohemia',
    name: 'Kingdom of Bohemia',
    uprisingTitle: 'Bohemian Revolt',
    color: '#e11d48',
    flag: { kind: 'niemela', id: 'kingdom-of-bohemia', name: 'Kingdom of Bohemia' },
    government: 'kingdom',
    motto: 'Pravda Vítězí',
    countryIso2s: ['CZ'],
    excludeOwnerKeywords: ['czech', 'bohemia'],
  },
  {
    id: 'poland_underground',
    name: 'Polish Underground State',
    uprisingTitle: 'Warsaw Uprising',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'polish-underground-state', name: 'Polish Underground State' },
    government: 'republic',
    motto: 'Jeszcze Polska nie zginęła',
    countryIso2s: ['PL'],
    minYear: 1914,
    excludeOwnerKeywords: ['poland', 'polish'],
  },
  {
    id: 'poland_november',
    name: 'Polish National Government',
    uprisingTitle: 'November Uprising',
    color: '#e11d48',
    flag: { kind: 'niemela', id: 'PL', name: 'Poland' },
    government: 'republic',
    motto: 'Za naszą i waszą wolność',
    countryIso2s: ['PL'],
    maxYear: 1913,
    excludeOwnerKeywords: ['poland', 'polish'],
  },
  {
    id: 'hungary_rev',
    name: 'Hungarian Revolutionary State',
    uprisingTitle: 'Hungarian Uprising',
    color: '#16a34a',
    flag: { kind: 'url', url: './flags/kr/hu_1918.png', name: 'Hungarian Revolution' },
    government: 'republic',
    motto: 'Isten, áldd meg a magyart',
    countryIso2s: ['HU'],
    excludeOwnerKeywords: ['hungary', 'hungarian'],
  },
  {
    id: 'greece_indep',
    name: 'Hellenic Republic',
    uprisingTitle: 'Greek War of Independence',
    color: '#0284c7',
    flag: { kind: 'niemela', id: 'GR', name: 'Greece' },
    government: 'republic',
    motto: 'Eleftheria i Thanatos',
    countryIso2s: ['GR'],
    excludeOwnerKeywords: ['greece', 'hellen', 'byzant'],
  },
  {
    id: 'flanders',
    name: 'Flemish Republic',
    uprisingTitle: 'Flemish Movement',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'BE-VLG', name: 'Flanders' },
    government: 'republic',
    motto: 'Vlaanderen boven',
    countryIso2s: ['BE'],
    excludeOwnerKeywords: ['flanders', 'flemish'],
  },
  {
    id: 'wallonia',
    name: 'Walloon Republic',
    uprisingTitle: 'Walloon Revolt',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'BE-WAL', name: 'Wallonia' },
    government: 'republic',
    motto: 'Wallon toujours',
    countryIso2s: ['BE'],
    excludeOwnerKeywords: ['wallonia', 'walloon'],
  },

  // --- EASTERN EUROPE & RUSSIA ---
  {
    id: 'cossack_hetmanate',
    name: 'Cossack Hetmanate',
    uprisingTitle: 'Cossack Rebellion',
    color: '#0284c7',
    flag: { kind: 'niemela', id: 'cossack-hetmanate', name: 'Cossack Hetmanate' },
    government: 'confederation',
    motto: 'For Freedom and the Host',
    countryIso2s: ['UA'],
    maxYear: 1900,
    excludeOwnerKeywords: ['ukrain', 'cossack', 'hetmanate'],
  },
  {
    id: 'ukrainian_peoples_republic',
    name: 'Ukrainian People’s Republic',
    uprisingTitle: 'Ukrainian War of Independence',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'UA', name: 'Ukraine' },
    government: 'republic',
    motto: 'Slava Ukraini',
    countryIso2s: ['UA'],
    minYear: 1901,
    excludeOwnerKeywords: ['ukrain'],
  },
  {
    id: 'ichkeria',
    name: 'Republic of Ichkeria',
    uprisingTitle: 'Caucasian Imamate Revolt',
    color: '#15803d',
    flag: { kind: 'niemela', id: 'ichkeria', name: 'Chechen Republic of Ichkeria' },
    government: 'republic',
    motto: 'Freedom or Death',
    provinceIds: ['RU_NCA'],
  },
  {
    id: 'kuban',
    name: 'Kuban People’s Republic',
    uprisingTitle: 'Kuban Cossack Rising',
    color: '#0284c7',
    flag: { kind: 'niemela', id: 'kuban-peoples-republic', name: 'Kuban People’s Republic' },
    government: 'republic',
    motto: 'From Sea to Steppe',
    provinceIds: ['RU_KDA'],
  },
  {
    id: 'don_republic',
    name: 'Don Cossack Republic',
    uprisingTitle: 'Don Cossack Rebellion',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'don-republic', name: 'Don Republic' },
    government: 'republic',
    motto: 'Glory to the Quiet Don',
    provinceIds: ['RU_ROS'],
  },
  {
    id: 'karelia',
    name: 'Republic of Karelia',
    uprisingTitle: 'Karelian Uprising',
    color: '#059669',
    flag: { kind: 'niemela', id: 'RU-KR', name: 'Republic of Karelia' },
    government: 'republic',
    motto: 'Forest and Lake Free',
    provinceIds: ['RU_KR', 'RU_MUR'],
  },
  {
    id: 'tatarstan',
    name: 'Idel-Ural (Tatarstan)',
    uprisingTitle: 'Idel-Ural Revolt',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'RU-TA', name: 'Tatarstan' },
    government: 'republic',
    motto: 'Buldirabiz',
    provinceFilter: (t) => t.countryIso2 === 'RU' && /tatar|bashk|kazan|volga/i.test(t.name),
  },
  {
    id: 'siberian_republic',
    name: 'Siberian Republic',
    uprisingTitle: 'Siberian Regionalist Revolt',
    color: '#15803d',
    flag: { kind: 'niemela', id: 'siberian-republic', name: 'Siberian Republic' },
    government: 'federation',
    motto: 'Through Siberia to the Ocean',
    provinceFilter: (t) => t.countryIso2 === 'RU' && t.lon >= 62,
  },

  // --- MIDDLE EAST & NORTH AFRICA ---
  {
    id: 'kurdistan',
    name: 'Republic of Kurdistan',
    uprisingTitle: 'Kurdish Rebellion',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'kurdistan', name: 'Kurdistan' },
    government: 'republic',
    motto: 'Biji Kurdistan',
    provinceIds: ['TR_R15', 'TR_R16', 'TR_R13', 'IQ_R1', 'IQ_R4', 'SY_R6', 'IR_R1', 'IR_R2'],
  },
  {
    id: 'arab_revolt',
    name: 'Kingdom of Hejaz (Arab Revolt)',
    uprisingTitle: 'Great Arab Revolt',
    color: '#15803d',
    flag: { kind: 'niemela', id: 'kingdom-of-hejaz_1920', name: 'Kingdom of Hejaz' },
    government: 'kingdom',
    motto: 'One Arab Nation',
    countryIso2s: ['SA', 'JO', 'SY', 'IQ'],
    excludeOwnerKeywords: ['arab', 'saudi', 'hejaz', 'syria', 'iraq', 'jordan', 'nejd', 'jabal'],
  },
  {
    id: 'rif_republic',
    name: 'Republic of the Rif',
    uprisingTitle: 'Rif War Uprising',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'rif-republic', name: 'Republic of the Rif' },
    government: 'republic',
    motto: 'Freedom for the Rif',
    countryIso2s: ['MA'],
    excludeOwnerKeywords: ['morocco', 'rif'],
  },
  {
    id: 'amazigh',
    name: 'Amazigh Confederation',
    uprisingTitle: 'Kabyle & Amazigh Rising',
    color: '#0284c7',
    flag: { kind: 'niemela', id: 'amazigh', name: 'Amazigh' },
    government: 'confederation',
    motto: 'Imazighen — Free Men',
    countryIso2s: ['DZ', 'TN', 'LY'],
    excludeOwnerKeywords: ['amazigh', 'berber'],
  },
  {
    id: 'algerian_fln',
    name: 'Algerian Republic (FLN)',
    uprisingTitle: 'Algerian War of Independence',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'DZ', name: 'Algeria' },
    government: 'republic',
    motto: 'By the People and for the People',
    countryIso2s: ['DZ'],
    minYear: 1914,
    excludeOwnerKeywords: ['algeria', 'exile'],
  },
  {
    id: 'egypt_rev',
    name: 'Free Republic of Egypt',
    uprisingTitle: 'Urabi / Egyptian Revolution',
    color: '#b91c1c',
    flag: { kind: 'niemela', id: 'EG', name: 'Egypt' },
    government: 'republic',
    motto: 'Egypt for the Egyptians',
    countryIso2s: ['EG'],
    excludeOwnerKeywords: ['egypt', 'uar'],
  },
  {
    id: 'mahdist_sudan',
    name: 'Mahdist State of Sudan',
    uprisingTitle: 'Mahdist Revolt',
    color: '#0f766e',
    flag: { kind: 'niemela', id: 'SD', name: 'Sudan' },
    government: 'caliphate',
    motto: 'Victory from the Nile',
    countryIso2s: ['SD'],
    excludeOwnerKeywords: ['sudan', 'mahdist', 'darfur'],
  },

  // --- ASIA ---
  {
    id: 'tibet',
    name: 'Free Tibet',
    uprisingTitle: 'Tibetan Uprising',
    color: '#ca8a04',
    flag: { kind: 'niemela', id: 'tibet', name: 'Tibet' },
    government: 'kingdom',
    motto: 'Snow Lion of Freedom',
    provinceIds: ['CN_XZ'],
  },
  {
    id: 'east_turkestan',
    name: 'East Turkestan Republic',
    uprisingTitle: 'East Turkestan Revolt',
    color: '#0ea5e9',
    flag: { kind: 'niemela', id: 'east-turkestan', name: 'East Turkestan Republic' },
    government: 'republic',
    motto: 'Freedom over the Tarim',
    provinceIds: ['CN_XJ'],
  },
  {
    id: 'manchuria',
    name: 'Manchurian State',
    uprisingTitle: 'Manchurian Separatist Rising',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'manchukuo', name: 'Manchukuo' },
    government: 'empire',
    motto: 'Harmony of Five Peoples',
    provinceIds: ['CN_HL', 'CN_JL', 'CN_LN'],
    excludeOwnerKeywords: ['manchu'],
  },
  {
    id: 'taiping',
    name: 'Taiping Heavenly Kingdom',
    uprisingTitle: 'Taiping Rebellion',
    color: '#b91c1c',
    flag: {
      kind: 'custom',
      name: 'Taiping Heavenly Kingdom',
      config: {
        layout: 'bordered',
        primaryColor: '#b91c1c',
        secondaryColor: '#facc15',
        tertiaryColor: '#facc15',
        emblem: 'text',
        emblemColor: '#fef08a',
        emblemText: '天',
        emblemScale: 1.15,
      },
    },
    government: 'caliphate',
    motto: 'Heavenly Kingdom of Great Peace',
    provinceIds: ['CN_GX', 'CN_GD', 'CN_HN', 'CN_JX', 'CN_JS', 'CN_AH', 'CN_ZJ', 'CN_FJ'],
    maxYear: 1930,
  },
  {
    id: 'xinhai_roc',
    name: 'Chinese Revolutionary Republic',
    uprisingTitle: 'Xinhai Revolution',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'republic-of-china_1928', name: 'Republic of China' },
    government: 'republic',
    motto: 'Three Principles of the People',
    countryIso2s: ['CN'],
    minYear: 1900,
    excludeOwnerKeywords: ['republic of china', 'kuomintang', 'china'],
  },
  {
    id: 'sikh_empire',
    name: 'Sikh Confederacy (Punjab)',
    uprisingTitle: 'Punjab Uprising',
    color: '#ea580c',
    flag: { kind: 'niemela', id: 'sikh-empire', name: 'Sikh Empire' },
    government: 'empire',
    motto: 'Deg Tegh Fateh',
    provinceIds: ['IN_PB'],
  },
  {
    id: 'free_bengal',
    name: 'Republic of Bengal',
    uprisingTitle: 'Bengal Liberation Revolt',
    color: '#059669',
    flag: { kind: 'niemela', id: 'BD', name: 'Bengal' },
    government: 'republic',
    motto: 'Amar Sonar Bangla',
    provinceIds: ['IN_WB'],
    countryIso2s: ['BD'],
    excludeOwnerKeywords: ['bangladesh', 'bengal'],
  },
  {
    id: 'viet_minh',
    name: 'Viet Minh Liberation Front',
    uprisingTitle: 'August Revolution',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'viet-cong', name: 'Viet Liberation Front' },
    government: 'peoples_republic',
    motto: 'Independence and Freedom',
    countryIso2s: ['VN'],
    minYear: 1914,
    excludeOwnerKeywords: ['vietnam', 'viet minh', 'indochina'],
  },
  {
    id: 'indonesia_rev',
    name: 'Indonesian Republic',
    uprisingTitle: 'Indonesian National Revolution',
    color: '#ef4444',
    flag: { kind: 'niemela', id: 'ID', name: 'Indonesia' },
    government: 'republic',
    motto: 'Merdeka!',
    countryIso2s: ['ID'],
    excludeOwnerKeywords: ['indonesia'],
  },
  {
    id: 'philippine_rev',
    name: 'Katipunan Republic',
    uprisingTitle: 'Philippine Revolution',
    color: '#2563eb',
    flag: { kind: 'niemela', id: 'PH', name: 'Philippines' },
    government: 'republic',
    motto: 'Maka-Diyos, Maka-Tao, Makabansa',
    countryIso2s: ['PH'],
    excludeOwnerKeywords: ['philippines'],
  },
  {
    id: 'korean_indep',
    name: 'Provisional Republic of Korea',
    uprisingTitle: 'March 1st Independence Movement',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'KR', name: 'Korea' },
    government: 'republic',
    motto: 'Manse!',
    countryIso2s: ['KR', 'KP'],
    excludeOwnerKeywords: ['korea'],
  },
  {
    id: 'ryukyu',
    name: 'Ryukyu Kingdom',
    uprisingTitle: 'Ryukyu Restoration',
    color: '#b91c1c',
    flag: { kind: 'niemela', id: 'ryukyu-kingdom', name: 'Ryukyu Kingdom' },
    government: 'kingdom',
    motto: 'Bridge of Nations',
    provinceFilter: (t) => t.countryIso2 === 'JP' && t.lat < 30,
  },

  // --- AFRICA ---
  {
    id: 'biafra',
    name: 'Republic of Biafra',
    uprisingTitle: 'Biafran Secession',
    color: '#15803d',
    flag: { kind: 'niemela', id: 'biafra', name: 'Republic of Biafra' },
    government: 'republic',
    motto: 'Peace, Unity, Freedom',
    provinceIds: ['NG_R8', 'NG_R6', 'NG_R4'],
  },
  {
    id: 'katanga',
    name: 'State of Katanga',
    uprisingTitle: 'Katanga Crisis',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'katanga', name: 'State of Katanga' },
    government: 'republic',
    motto: 'Riches of the Copperbelt',
    provinceFilter: (t) => t.countryIso2 === 'CD' && t.lat < -5,
  },
  {
    id: 'zulu',
    name: 'Zulu Kingdom',
    uprisingTitle: 'Anglo-Zulu Uprising',
    color: '#991b1b',
    flag: { kind: 'niemela', id: 'zulu', name: 'Zulu Kingdom' },
    government: 'kingdom',
    motto: 'Bayete!',
    provinceIds: ['ZA_NL'],
  },
  {
    id: 'transvaal_boers',
    name: 'South African Republic (Boers)',
    uprisingTitle: 'Boer Rebellion',
    color: '#166534',
    flag: { kind: 'niemela', id: 'ZA-ZAR', name: 'South African Republic (Transvaal)' },
    government: 'republic',
    motto: 'Eendracht Maakt Macht',
    provinceIds: ['ZA_GT', 'ZA_MP', 'ZA_LP', 'ZA_NW', 'ZA_FS'],
  },
  {
    id: 'mau_mau',
    name: 'Kenyan Liberation Army',
    uprisingTitle: 'Mau Mau Uprising',
    color: '#dc2626',
    flag: { kind: 'niemela', id: 'KE', name: 'Kenya' },
    government: 'republic',
    motto: 'Harambee!',
    countryIso2s: ['KE'],
    excludeOwnerKeywords: ['kenya'],
  },

  // --- AMERICAS ---
  {
    id: 'csa',
    name: 'Confederate States',
    uprisingTitle: 'Southern Secession',
    color: '#64748b',
    flag: { kind: 'niemela', id: 'csa_1863', name: 'Confederate States of America' },
    government: 'confederation',
    motto: 'Deo Vindice',
    provinceIds: ['US_VA', 'US_NC', 'US_SC', 'US_GA', 'US_FL', 'US_AL', 'US_MS', 'US_LA', 'US_AR', 'US_TN'],
  },
  {
    id: 'texas',
    name: 'Republic of Texas',
    uprisingTitle: 'Texas Revolution',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'republic-of-texas', name: 'Republic of Texas' },
    government: 'republic',
    motto: 'Remember the Alamo',
    provinceIds: ['US_TX'],
  },
  {
    id: 'california',
    name: 'California Republic',
    uprisingTitle: 'Bear Flag Revolt',
    color: '#b45309',
    flag: { kind: 'niemela', id: 'US-CA', name: 'California' },
    government: 'republic',
    motto: 'Eureka',
    provinceIds: ['US_CA'],
  },
  {
    id: 'quebec',
    name: 'Republic of Quebec',
    uprisingTitle: 'Patriotes Rebellion',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'CA-QC', name: 'Quebec' },
    government: 'republic',
    motto: 'Je me souviens',
    provinceIds: ['CA_QC'],
  },
  {
    id: 'yucatan',
    name: 'Republic of Yucatán',
    uprisingTitle: 'Yucatán Secession',
    color: '#15803d',
    flag: { kind: 'niemela', id: 'republic-of-yucatan', name: 'Republic of Yucatán' },
    government: 'republic',
    motto: 'Libre y Soberana',
    provinceIds: ['MX_YUC', 'MX_ROO', 'MX_CAM'],
  },
  {
    id: 'riograndense',
    name: 'Riograndense Republic',
    uprisingTitle: 'Ragamuffin War',
    color: '#16a34a',
    flag: { kind: 'niemela', id: 'riograndense-republic', name: 'Riograndense Republic' },
    government: 'republic',
    motto: 'Liberdade, Igualdade, Humanidade',
    provinceIds: ['BR_RS', 'BR_SC'],
  },
  {
    id: 'gran_colombia_patriots',
    name: 'Gran Colombia Patriots',
    uprisingTitle: 'Bolivarian War of Independence',
    color: '#eab308',
    flag: { kind: 'niemela', id: 'gran-colombia', name: 'Gran Colombia' },
    government: 'republic',
    motto: 'Libertad y Orden',
    countryIso2s: ['CO', 'VE', 'EC'],
    maxYear: 1850,
    excludeOwnerKeywords: ['colombia', 'venezuela', 'ecuador'],
  },
  {
    id: 'haitian_rev',
    name: 'Republic of Haiti',
    uprisingTitle: 'Haitian Revolution',
    color: '#1d4ed8',
    flag: { kind: 'niemela', id: 'HT', name: 'Haiti' },
    government: 'republic',
    motto: 'L’Union Fait La Force',
    countryIso2s: ['HT'],
    excludeOwnerKeywords: ['haiti'],
  },
];

export function matchesRebellionProvince(def: HistoricalRebellionDef, t: TerritoryStatic | undefined): boolean {
  if (!t) return false;
  if (def.provinceIds && def.provinceIds.includes(t.id)) return true;
  if (def.provinceFilter && def.provinceFilter(t)) return true;
  if (def.countryIso2s && def.countryIso2s.includes(t.countryIso2)) return true;
  return false;
}

export function getCurrentYear(state: GameState): number {
  return state.startYear + Math.floor(((state.turn - 1) * state.monthsPerTurn) / 12);
}

export function findMatchingHistoricalRebellion(
  state: GameState,
  territoryId: string,
  ownerNation: Nation | null | undefined
): HistoricalRebellionDef | null {
  const tStatic = WORLD_MAP.byId[territoryId];
  if (!tStatic || !ownerNation) return null;
  const year = getCurrentYear(state);
  const ownerLower = ownerNation.name.toLowerCase();

  let bestDef: HistoricalRebellionDef | null = null;
  let bestSpecificity = -1;

  for (const def of HISTORICAL_REBELLIONS) {
    if (def.minYear !== undefined && year < def.minYear) continue;
    if (def.maxYear !== undefined && year > def.maxYear) continue;

    // Skip if already active as a living nation
    const hrebId = `HREB_${def.id.toUpperCase()}`;
    if (state.nations[hrebId] && !state.nations[hrebId].isEliminated) continue;

    // Skip if the owner IS already that nationality
    const nameWord = def.name.toLowerCase();
    if (ownerLower.includes(nameWord) || nameWord.includes(ownerLower)) continue;
    if (def.excludeOwnerKeywords?.some((kw) => ownerLower.includes(kw.toLowerCase()))) continue;

    const isExactProv = Boolean(def.provinceIds?.includes(tStatic.id));
    const isFilterMatch = Boolean(def.provinceFilter?.(tStatic));
    const isCountryMatch = Boolean(def.countryIso2s?.includes(tStatic.countryIso2));
    if (!isExactProv && !isFilterMatch && !isCountryMatch) continue;

    const spec = isExactProv ? 3 : isFilterMatch ? 2 : 1;
    if (spec > bestSpecificity) {
      bestSpecificity = spec;
      bestDef = def;
    }
  }

  return bestDef;
}

export function getHistoricalCivilWarName(
  nation: Nation,
  year: number
): { name: string; government: GovernmentId; motto: string } {
  const lower = nation.name.toLowerCase();
  if (lower.includes('united states') || nation.id.startsWith('US')) {
    return year >= 1900
      ? { name: 'Combined Syndicates of America', government: 'peoples_republic', motto: 'Break the Chains' }
      : { name: 'Confederate States', government: 'confederation', motto: 'Deo Vindice' };
  }
  if (lower.includes('spain')) {
    return nation.government === 'republic'
      ? { name: 'Nationalist Spain', government: 'empire', motto: 'Una, Grande y Libre' }
      : { name: 'Spanish Republic', government: 'republic', motto: '¡No pasarán!' };
  }
  if (lower.includes('russia') || lower.includes('soviet')) {
    return lower.includes('soviet')
      ? { name: 'White Russian Movement', government: 'kingdom', motto: 'One and Indivisible Russia' }
      : { name: 'Red Soviet Republic', government: 'peoples_republic', motto: 'Workers of the World, Unite!' };
  }
  if (lower.includes('france') || lower.includes('french')) {
    return { name: 'French Commune', government: 'peoples_republic', motto: 'Vive la Commune!' };
  }
  if (lower.includes('german')) {
    return { name: 'Spartacist Council Republic', government: 'peoples_republic', motto: 'All Power to the Councils' };
  }
  if (lower.includes('china') || lower.includes('qing')) {
    return year >= 1925
      ? { name: 'Chinese Red Army', government: 'peoples_republic', motto: 'Serve the People' }
      : { name: 'Revolutionary Kuomintang', government: 'republic', motto: 'Three Principles of the People' };
  }
  if (lower.includes('british') || lower.includes('united kingdom')) {
    return { name: 'Union of Britain', government: 'peoples_republic', motto: 'Solidarity Forever' };
  }
  if (lower.includes('mexico')) {
    return { name: 'Constitutionalist Army', government: 'republic', motto: 'Tierra y Libertad' };
  }
  return nation.government === 'republic'
    ? { name: `Free ${nation.name}`, government: 'republic', motto: 'Restore the Republic' }
    : { name: `Revolutionary ${nation.name}`, government: 'peoples_republic', motto: 'Down with the Crown' };
}
