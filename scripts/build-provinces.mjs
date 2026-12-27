import fs from 'node:fs';
import * as shapefile from 'shapefile';
import * as topojsonServer from 'topojson-server';
import * as topojsonSimplify from 'topojson-simplify';
import * as topojsonClient from 'topojson-client';
import { geoPath, geoProjection } from 'd3-geo';

const SHP_PATH =
  'C:/Users/58424/.gemini/antigravity/brain/fabb4c52-f8fe-4ef0-83be-b3eeacd62191/scratch/ne_10m_admin1/ne_10m_admin_1_states_provinces.shp';
const FLAGS_JSON_PATH =
  'C:/Users/58424/.gemini/antigravity/brain/fabb4c52-f8fe-4ef0-83be-b3eeacd62191/scratch/flags.json';
const OUT_TOPO_PATH = 'c:/Users/58424/dev/battle-royale/src/data/worldProvinces.json';
const OUT_CURATED_PATH = 'c:/Users/58424/dev/battle-royale/src/data/curatedFlags.ts';

const clean = (s) => (typeof s === 'string' ? s.replace(/\0/g, '').trim() : '');

const flagsCatalog = JSON.parse(fs.readFileSync(FLAGS_JSON_PATH, 'utf8'));
const flagById = new Map(flagsCatalog.flags.map((f) => [f.id, f]));
const flagByLowerName = new Map();
for (const f of flagsCatalog.flags) {
  if ((f.type || []).includes('subdivision') || (f.type || []).includes('historical')) {
    const k = String(f.name || '').toLowerCase();
    if (!flagByLowerName.has(k)) flagByLowerName.set(k, f.id);
  }
}

const COUNTRY_CONTINENT = {
  US: 'North America', CA: 'North America', MX: 'North America', CU: 'North America', GT: 'North America',
  HN: 'North America', SV: 'North America', NI: 'North America', CR: 'North America', PA: 'North America',
  DO: 'North America', HT: 'North America', JM: 'North America', BS: 'North America', BZ: 'North America',
  PR: 'North America', GL: 'North America', TT: 'North America',
  BR: 'South America', AR: 'South America', CO: 'South America', PE: 'South America', CL: 'South America',
  VE: 'South America', EC: 'South America', BO: 'South America', PY: 'South America', UY: 'South America',
  GY: 'South America', SR: 'South America', FK: 'South America', GF: 'South America',
  GB: 'Europe', FR: 'Europe', DE: 'Europe', IT: 'Europe', ES: 'Europe', PT: 'Europe', NL: 'Europe',
  BE: 'Europe', LU: 'Europe', CH: 'Europe', AT: 'Europe', PL: 'Europe', CZ: 'Europe', SK: 'Europe',
  HU: 'Europe', RO: 'Europe', BG: 'Europe', GR: 'Europe', RS: 'Europe', HR: 'Europe', BA: 'Europe',
  SI: 'Europe', ME: 'Europe', MK: 'Europe', AL: 'Europe', XK: 'Europe', MD: 'Europe', UA: 'Europe',
  BY: 'Europe', LT: 'Europe', LV: 'Europe', EE: 'Europe', FI: 'Europe', SE: 'Europe', NO: 'Europe',
  DK: 'Europe', IS: 'Europe', IE: 'Europe', RU: 'Europe',
  AU: 'Oceania', NZ: 'Oceania', PG: 'Oceania', FJ: 'Oceania', SB: 'Oceania', VU: 'Oceania', NC: 'Oceania',
};

const DROP_ADM0_A3 = new Set([
  'ATA', 'ATF', 'ESB', 'USG', 'WSB', 'KAS', 'KAB', 'IOA', 'CSI', 'PGA', 'CLP', 'HMD', 'BVT', 'SGS', 'UMI',
]);

const DROP_MICRO_ISOS = new Set([
  'PM', 'PF', 'SC', 'KI', 'MV', 'TO', 'WS', 'FM', 'MH', 'PW', 'NR', 'TV', 'GD', 'VC', 'BB', 'LC', 'DM', 'AG', 'KN',
  'CW', 'AW', 'SX', 'BQ', 'KY', 'TC', 'VG', 'VI', 'BM', 'AI', 'MS', 'FO', 'AX', 'GI', 'GG', 'JE', 'IM', 'AD', 'SM',
  'MC', 'LI', 'VA', 'MT', 'SG', 'BH', 'KM', 'ST', 'CV', 'MU', 'SH', 'PN', 'WF', 'NU', 'CK', 'TK', 'AS', 'GU', 'MP',
  'MO', 'HK', 'NF', 'CC', 'CX', 'BL', 'MF',
]);

// Target cluster counts for spatial k-means countries (aiming for ~950-1,100 total provinces globally)
const KMEANS_TARGETS = {
  TR: 16, JP: 14, IR: 14, EG: 10, DZ: 12, NG: 12, ID: 14, CO: 10, PE: 10, VE: 9,
  RO: 10, VN: 10, TH: 10, PH: 10, LY: 8, SA: 10, KZ: 12, SE: 10, NO: 9, FI: 8,
  ZA: 9, PK: 8, ET: 9, CD: 10, SD: 8, MA: 8, CL: 10, IQ: 8, AF: 8, SY: 6,
  GR: 8, PT: 6, NL: 6, BE: 4, CH: 5, AT: 6, CZ: 5, HU: 5, BG: 5, RS: 5,
  BY: 6, KR: 6, KP: 5, MM: 8, UZ: 6, NZ: 6, BO: 7, EC: 5, PY: 5, UY: 4,
  TZ: 7, KE: 6, AO: 7, MZ: 7, ZM: 6, ZW: 5, MG: 6, CM: 6, ML: 6, NE: 6,
  TD: 6, MR: 5, SO: 6, GH: 5, CI: 5, NA: 5, BW: 5, MN: 7, TM: 5, YE: 5,
  OM: 4, CU: 4, IE: 4, DK: 3, SK: 3, HR: 3, BA: 3, GL: 4, LA: 4, KH: 4,
  MY: 5, BD: 5, NP: 4, LK: 3, TN: 4, UG: 4, SN: 4, GN: 4, BF: 4, CG: 4,
  GA: 3, SS: 4, ER: 3, KG: 4, TJ: 3, GE: 3, AZ: 3, LT: 3, LV: 3, EE: 3,
  GT: 3, HN: 3, NI: 3, PA: 3, CR: 3, DO: 3, HT: 2, PG: 5, AU: 10,
};

function inferContinent(iso, lat, lon) {
  if (COUNTRY_CONTINENT[iso]) return COUNTRY_CONTINENT[iso];
  if (lon < -30) return lat > 12 ? 'North America' : 'South America';
  if (lat > 35 && lon >= -25 && lon < 60) return 'Europe';
  if (lat < 36 && lon >= -20 && lon < 52) return 'Africa';
  if (lon >= 112 && lat < -10) return 'Oceania';
  return 'Asia';
}

function inferTerrain(name, lat, continent) {
  const lower = name.toLowerCase();
  if (/alps|tyrol|tibet|xizang|kashmir|and(es|ean)|mountain|zagros|caucasus|sichuan|yunnan|swiss|switzerland|nepal|bhutan|afghan|armenia|georgia|chile|peru|bolivia|ethiopia|abyssinia|norway|austria|pyrenees|aragon|basque|scotland|highland|wales|kurdistan|east.*anatolia|pontus|colorado|montana|wyoming|utah|idaho|qinghai|tajik|kyrgyz/.test(lower)) {
    return 'mountains';
  }
  if (/sahara|arab|hejaz|nejd|syria|iraq|libya|cyrenaica|tripolitania|egypt|desert|atacama|rajasthan|xinjiang|baloch|namib|botswana|mauritania|mali|niger|chad|sudan|darfur|somalia|yemen|oman|saudi|qatar|kuwait|uae|jordan|turkmen|uzbek|khorasan|nevada|arizona|new mexico|sonora|chihuahua/.test(lower)) {
    return 'desert';
  }
  if (Math.abs(lat) > 61 || /siberia|yakutia|sakha|chukot|kamchat|magadan|lapland|karelia|murmansk|arkhangel|yamal|krasnoyarsk|alaska|yukon|nunavut|northwest territories|greenland|iceland|patagonia|norrland|finnmark|troms/.test(lower)) {
    return 'tundra';
  }
  if (/amazon|congo|forest|finland|kalimantan|sumatra|papua|myanmar|laos|cambodia|vietnam|manchuria|heilongjiang|jilin|masuria|brittany|galicia|oregon|washington|british columbia|quebec|ontario|sweden|svealand|belarus|latvia|estonia|para|acre|roraima|amapa/.test(lower)) {
    return 'forest';
  }
  if (/tokyo|kanto|osaka|kansai|new york|london|southern england|île-de-france|paris|berlin|brandenburg|rhine|nordrhein|lombardy|lombardia|rome|lazio|madrid|beijing|shanghai|jiangsu|guangdong|california|texas|florida|illinois|pennsylvania|ohio|jakarta|java|seoul|singapore|taiwan|netherlands|belgium|moscow|moskva|istanbul/.test(lower)) {
    return 'urban';
  }
  if (/island|sicily|sicilia|sardinia|sardegna|corsica|corse|cuba|japan|kyushu|shikoku|hokkaido|ireland|philippines|luzon|mindanao|sri lanka|madagascar|new zealand|tasmania|fiji|jamaica|haiti|dominican|bahamas|cyprus|greece|peloponnese|malay|sulawesi|normandy|normandie|provence|andalusia|andaluc|catalonia|catalu|veneto|naples|campania|apulia|pomerania|odesa|crimea|nova scotia|hawaii|alentejo|algarve/.test(lower)) {
    return 'coastal';
  }
  if (continent === 'Europe' || continent === 'North America' || continent === 'South America') {
    return 'plains';
  }
  return 'plains';
}

// Normalize raw Natural Earth feature into { iso, countryName, sub, name, region, geonunit, lat, lon }
function normalizeRawFeature(p) {
  let iso = clean(p.iso_a2);
  const adm0 = clean(p.adm0_a3);
  if (DROP_ADM0_A3.has(adm0) || iso === 'AQ' || iso === 'TF') return null;

  let countryName = clean(p.admin);
  if (adm0 === 'SOL') {
    iso = 'SO';
    countryName = 'Somaliland';
  } else if (adm0 === 'CYN') {
    iso = 'CY';
    countryName = 'Northern Cyprus';
  } else if (adm0 === 'KOS' || adm0 === 'KVX') {
    iso = 'XK';
    countryName = 'Kosovo';
  } else if (adm0 === 'SAH') {
    iso = 'EH';
    countryName = 'Western Sahara';
  } else if (adm0 === 'SDS') {
    iso = 'SS';
    countryName = 'South Sudan';
  } else if (adm0 === 'PSE') {
    iso = 'PS';
    countryName = 'Palestine';
  } else if (adm0 === 'TWN') {
    iso = 'TW';
    countryName = 'Taiwan';
  }
  if (!iso || iso === '-99' || iso === '-1') return null;
  if (DROP_MICRO_ISOS.has(iso)) return null;

  const sub = clean(p.iso_3166_2);
  const name = clean(p.name_en) || clean(p.name);
  const region = clean(p.region);
  const geonunit = clean(p.geonunit);
  const lat = Number(p.latitude) || 0;
  const lon = Number(p.longitude) || 0;

  if (iso === 'FR') {
    if (geonunit === 'French Guiana') {
      return { iso: 'GF', countryName: 'French Guiana', sub: 'GF', name: 'French Guiana', region: 'French Guiana', geonunit, lat, lon, fixedKey: 'GF_ALL', fixedFlag: 'GF' };
    }
    if (['Martinique', 'Guadeloupe', 'Réunion', 'Mayotte'].includes(geonunit) || ['Martinique', 'Guadeloupe', 'Réunion', 'Mayotte'].includes(region)) {
      return null;
    }
  }
  if (iso === 'RU' && (sub === 'UA-43' || sub === 'UA-40')) {
    return { iso: 'UA', countryName: 'Ukraine', sub: 'UA-43', name: 'Crimea', region: 'Crimea', geonunit, lat, lon, fixedKey: 'UA_CRM', fixedFlag: 'UA-43' };
  }
  if (iso === 'CN' && sub === 'CN-X01~') return null;

  return { iso, countryName, sub, name, region, geonunit, lat, lon };
}

// Direct deterministic key for countries with clean Admin-1 subdivisions
function directClassify(item) {
  if (item.fixedKey) {
    return { key: item.fixedKey, name: item.name, iso: item.iso, countryName: item.countryName, flagId: item.fixedFlag };
  }
  const { iso, sub, name, region, geonunit, countryName, lat, lon } = item;

  if (iso === 'DE') {
    const merge = {
      'DE-BE': ['DE_BB', 'Brandenburg-Berlin', 'DE-BB'],
      'DE-BB': ['DE_BB', 'Brandenburg-Berlin', 'DE-BB'],
      'DE-HH': ['DE_SH', 'Schleswig-Holstein', 'DE-SH'],
      'DE-SH': ['DE_SH', 'Schleswig-Holstein', 'DE-SH'],
      'DE-HB': ['DE_NI', 'Lower Saxony', 'DE-NI'],
      'DE-NI': ['DE_NI', 'Lower Saxony', 'DE-NI'],
      'DE-SL': ['DE_RP', 'Rhineland-Palatinate', 'DE-RP'],
      'DE-RP': ['DE_RP', 'Rhineland-Palatinate', 'DE-RP'],
    };
    if (merge[sub]) return { key: merge[sub][0], name: merge[sub][1], iso, countryName: 'Germany', flagId: merge[sub][2] };
    const cleanName = name
      .replace('Bayern', 'Bavaria')
      .replace('Sachsen-Anhalt', 'Saxony-Anhalt')
      .replace('Sachsen', 'Saxony')
      .replace('Thüringen', 'Thuringia')
      .replace('Nordrhein-Westfalen', 'North Rhine-Westphalia')
      .replace('Hessen', 'Hesse');
    return { key: sub.replace('-', '_'), name: cleanName, iso, countryName: 'Germany', flagId: sub };
  }

  if (iso === 'US') {
    if (sub === 'US-DC' || sub === 'US-MD') return { key: 'US_MD', name: 'Maryland', iso, countryName: 'United States', flagId: 'US-MD' };
    if (sub === 'US-RI' || sub === 'US-MA') return { key: 'US_MA', name: 'Massachusetts', iso, countryName: 'United States', flagId: 'US-MA' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'United States', flagId: sub };
  }

  if (iso === 'CA') {
    if (sub === 'CA-PE' || sub === 'CA-NS') return { key: 'CA_NS', name: 'Nova Scotia & PEI', iso, countryName: 'Canada', flagId: 'CA-NS' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Canada', flagId: sub };
  }

  if (iso === 'PL') {
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Poland', flagId: sub };
  }

  if (iso === 'CN') {
    if (sub === 'CN-HK' || sub === 'CN-MO' || sub === 'CN-GD') return { key: 'CN_GD', name: 'Guangdong', iso, countryName: 'China', flagId: 'CN' };
    if (sub === 'CN-TJ' || sub === 'CN-HE') return { key: 'CN_HE', name: 'Hebei', iso, countryName: 'China', flagId: 'CN' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'China', flagId: 'CN' };
  }

  if (iso === 'BR') {
    if (sub === 'BR-DF' || sub === 'BR-GO') return { key: 'BR_GO', name: 'Goiás', iso, countryName: 'Brazil', flagId: 'BR-GO' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Brazil', flagId: sub };
  }

  if (iso === 'AR') {
    if (sub === 'AR-C' || sub === 'AR-B') return { key: 'AR_B', name: 'Buenos Aires', iso, countryName: 'Argentina', flagId: 'AR-B' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Argentina', flagId: sub };
  }

  if (iso === 'GY') {
    // Split along the Essequibo River using verified Natural Earth Admin-1 polygon coordinates:
    // West of Essequibo (Guayana Esequiba): GY-BA, GY-CU, GY-PM, GY-PT, GY-UD
    // East of Essequibo (Demerara-Berbice): GY-DE, GY-UT, GY-EB, GY-ES, GY-MA
    if (['GY-BA', 'GY-CU', 'GY-PM', 'GY-PT', 'GY-UD'].includes(sub)) {
      return { key: 'GY_ESQ', name: 'Essequibo', iso, countryName: 'Guyana', flagId: 'GY' };
    }
    return { key: 'GY_DEM', name: 'Demerara-Berbice', iso, countryName: 'Guyana', flagId: 'GY' };
  }

  if (iso === 'MX') {
    if (['MX-CMX', 'MX-DIF', 'MX-MEX', 'MX-MOR', 'MX-TLA'].includes(sub)) {
      return { key: 'MX_MEX', name: 'Mexico Valley', iso, countryName: 'Mexico', flagId: 'MX-MEX' };
    }
    if (['MX-COL', 'MX-JAL'].includes(sub)) return { key: 'MX_JAL', name: 'Jalisco', iso, countryName: 'Mexico', flagId: 'MX-JAL' };
    if (['MX-AGU', 'MX-ZAC'].includes(sub)) return { key: 'MX_ZAC', name: 'Zacatecas', iso, countryName: 'Mexico', flagId: 'MX-ZAC' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Mexico', flagId: sub };
  }

  if (iso === 'IN') {
    if (['IN-DL', 'IN-HR'].includes(sub)) return { key: 'IN_DL', name: 'Delhi & Haryana', iso, countryName: 'India', flagId: 'IN' };
    if (['IN-DD', 'IN-DN', 'IN-GJ'].includes(sub)) return { key: 'IN_GJ', name: 'Gujarat', iso, countryName: 'India', flagId: 'IN' };
    if (['IN-CH', 'IN-PB'].includes(sub)) return { key: 'IN_PB', name: 'Punjab', iso, countryName: 'India', flagId: 'IN' };
    if (['IN-PY', 'IN-TN'].includes(sub)) return { key: 'IN_TN', name: 'Tamil Nadu', iso, countryName: 'India', flagId: 'IN' };
    if (['IN-GA', 'IN-MH'].includes(sub)) return { key: 'IN_MH', name: 'Maharashtra', iso, countryName: 'India', flagId: 'IN' };
    if (['IN-TR', 'IN-MZ', 'IN-MN', 'IN-NL'].includes(sub)) return { key: 'IN_NE', name: 'Manipur & Mizoram', iso, countryName: 'India', flagId: 'IN' };
    if (['IN-SK', 'IN-WB'].includes(sub)) return { key: 'IN_WB', name: 'West Bengal', iso, countryName: 'India', flagId: 'IN' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'India', flagId: sub };
  }

  if (iso === 'UA') {
    if (['UA-30', 'UA-32'].includes(sub)) return { key: 'UA_32', name: 'Kyiv', iso, countryName: 'Ukraine', flagId: 'UA-32' };
    if (['UA-40', 'UA-43'].includes(sub)) return { key: 'UA_CRM', name: 'Crimea', iso, countryName: 'Ukraine', flagId: 'UA-43' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Ukraine', flagId: sub };
  }

  if (iso === 'RU') {
    if (sub === 'RU-KGD') return { key: 'RU_KGD', name: 'Kaliningrad', iso, countryName: 'Russia', flagId: 'RU-KGD' };
    if (['RU-MOW', 'RU-MOS'].includes(sub)) return { key: 'RU_MOS', name: 'Moscow', iso, countryName: 'Russia', flagId: 'RU-MOW' };
    if (['RU-SPE', 'RU-LEN'].includes(sub)) return { key: 'RU_LEN', name: 'Saint Petersburg & Leningrad', iso, countryName: 'Russia', flagId: 'RU-SPE' };
    if (['RU-AD', 'RU-KDA'].includes(sub)) return { key: 'RU_KDA', name: 'Kuban (Krasnodar)', iso, countryName: 'Russia', flagId: 'RU-KDA' };
    if (['RU-CE', 'RU-IN', 'RU-KB', 'RU-KC', 'RU-SE', 'RU-DA'].includes(sub)) return { key: 'RU_NCA', name: 'North Caucasus', iso, countryName: 'Russia', flagId: 'RU-DA' };
    if (['RU-ME', 'RU-CU', 'RU-MO'].includes(sub)) return { key: 'RU_MVD', name: 'Middle Volga', iso, countryName: 'Russia', flagId: 'RU' };
    if (['RU-YEV', 'RU-KHA'].includes(sub)) return { key: 'RU_KHA', name: 'Khabarovsk', iso, countryName: 'Russia', flagId: 'RU-KHA' };
    return { key: sub.replace('-', '_'), name, iso, countryName: 'Russia', flagId: sub };
  }

  if (iso === 'FR') {
    // Dedicated Alsace-Lorraine + split large French regions cleanly
    if (['FR-67', 'FR-68', 'FR-57', 'FR-54', 'FR-55', 'FR-88'].includes(sub)) {
      return { key: 'FR_ALS', name: 'Alsace-Lorraine', iso, countryName: 'France', flagId: 'FR-GES' };
    }
    if (region === 'Grand Est') return { key: 'FR_CHP', name: 'Champagne-Ardenne', iso, countryName: 'France', flagId: 'FR-GES' };
    if (region === 'Nouvelle-Aquitaine') {
      return lat > 45.3
        ? { key: 'FR_POI', name: 'Poitou-Limousin', iso, countryName: 'France', flagId: 'FR-NAQ' }
        : { key: 'FR_AQU', name: 'Aquitaine (Bordeaux)', iso, countryName: 'France', flagId: 'FR-NAQ' };
    }
    if (region === 'Occitania' || region === 'Occitanie') {
      return lon < 2.2
        ? { key: 'FR_TOU', name: 'Toulouse & Gascony', iso, countryName: 'France', flagId: 'FR-OCC' }
        : { key: 'FR_LAN', name: 'Languedoc', iso, countryName: 'France', flagId: 'FR-OCC' };
    }
    if (region === 'Auvergne-Rhône-Alpes') {
      return lon < 4.1
        ? { key: 'FR_AUV', name: 'Auvergne', iso, countryName: 'France', flagId: 'FR-ARA' }
        : { key: 'FR_RHO', name: 'Rhône-Alpes (Lyon)', iso, countryName: 'France', flagId: 'FR-ARA' };
    }
    if (region === 'Bourgogne-Franche-Comté') {
      return lon < 5.1
        ? { key: 'FR_BRG', name: 'Burgundy', iso, countryName: 'France', flagId: 'FR-BFC' }
        : { key: 'FR_FRC', name: 'Franche-Comté', iso, countryName: 'France', flagId: 'FR-BFC' };
    }
    const rMap = {
      'Île-de-France': ['FR_IDF', 'Île-de-France (Paris)', 'FR-IDF'],
      'Normandie': ['FR_NOR', 'Normandy', 'FR-NOR'],
      'Bretagne': ['FR_BRE', 'Brittany', 'FR-BRE'],
      'Hauts-de-France': ['FR_HDF', 'Picardy & Flanders', 'FR-HDF'],
      'Pays de la Loire': ['FR_PDL', 'Anjou & Loire', 'FR-PDL'],
      'Centre-Val de Loire': ['FR_CVL', 'Orléans & Berry', 'FR-CVL'],
      "Provence-Alpes-Côte-d'Azur": ['FR_PAC', 'Provence', 'FR-PAC'],
      'Corse': ['FR_COR', 'Corsica', 'FR-COR'],
    };
    const hit = rMap[region];
    if (hit) return { key: hit[0], name: hit[1], iso, countryName: 'France', flagId: hit[2] };
    return { key: 'FR_IDF', name: 'Île-de-France (Paris)', iso, countryName: 'France', flagId: 'FR-IDF' };
  }

  if (iso === 'GB') {
    if (geonunit === 'Scotland') {
      return lat > 56.4
        ? { key: 'GB_SCT_H', name: 'Scottish Highlands', iso, countryName: 'United Kingdom', flagId: 'GB-SCT' }
        : { key: 'GB_SCT_L', name: 'Scottish Lowlands', iso, countryName: 'United Kingdom', flagId: 'GB-SCT' };
    }
    if (geonunit === 'Wales') return { key: 'GB_WLS', name: 'Wales', iso, countryName: 'United Kingdom', flagId: 'GB-WLS' };
    if (geonunit === 'Northern Ireland') return { key: 'GB_NIR', name: 'Northern Ireland', iso, countryName: 'United Kingdom', flagId: 'GB-NIR' };
    const eMap = {
      'North West': ['GB_NW', 'Lancashire & Cumbria', 'GB-ENG'],
      'North East': ['GB_NE', 'Northumbria', 'GB-ENG'],
      'Yorkshire and the Humber': ['GB_YRK', 'Yorkshire', 'GB-ENG'],
      'West Midlands': ['GB_WMD', 'West Midlands', 'GB-ENG'],
      'East Midlands': ['GB_EMD', 'East Midlands', 'GB-ENG'],
      'Eastern': ['GB_ANG', 'East Anglia', 'GB-ENG'],
      'East': ['GB_ANG', 'East Anglia', 'GB-ENG'],
      'South West': ['GB_SW', 'Wessex & Cornwall', 'GB-ENG'],
      'South Western': ['GB_SW', 'Wessex & Cornwall', 'GB-ENG'],
      'South East': ['GB_SE', 'London & Kent', 'GB-ENG'],
    };
    const hit = eMap[region];
    if (hit) return { key: hit[0], name: hit[1], iso, countryName: 'United Kingdom', flagId: hit[2] };
    return { key: 'GB_SE', name: 'London & Kent', iso, countryName: 'United Kingdom', flagId: 'GB-ENG' };
  }

  if (iso === 'IT') {
    const rMap = {
      'Piemonte': ['IT_PIE', 'Piedmont', 'IT-21'],
      "Valle d'Aosta": ['IT_PIE', 'Piedmont', 'IT-21'],
      'Liguria': ['IT_LIG', 'Liguria (Genoa)', 'IT-42'],
      'Lombardia': ['IT_LOM', 'Lombardy (Milan)', 'IT-25'],
      'Veneto': ['IT_VEN', 'Veneto (Venice)', 'IT-34'],
      'Trentino-Alto Adige': ['IT_TRE', 'South Tyrol & Trentino', 'IT-32'],
      'Friuli-Venezia Giulia': ['IT_FVG', 'Friuli', 'IT-36'],
      'Emilia-Romagna': ['IT_EMR', 'Emilia-Romagna', 'IT-45'],
      'Toscana': ['IT_TOS', 'Tuscany (Florence)', 'IT-52'],
      'Umbria': ['IT_UMB', 'Umbria', 'IT-55'],
      'Marche': ['IT_MAR', 'Marche', 'IT-57'],
      'Abruzzo': ['IT_ABR', 'Abruzzo & Molise', 'IT-65'],
      'Molise': ['IT_ABR', 'Abruzzo & Molise', 'IT-65'],
      'Lazio': ['IT_LAZ', 'Lazio (Rome)', 'IT-62'],
      'Campania': ['IT_CAM', 'Campania (Naples)', 'IT-72'],
      'Apulia': ['IT_PUG', 'Apulia', 'IT-75'],
      'Basilicata': ['IT_BAS', 'Basilicata', 'IT-77'],
      'Calabria': ['IT_CAL', 'Calabria', 'IT-78'],
      'Sicily': ['IT_SIC', 'Sicily', 'IT-82'],
      'Sicilia': ['IT_SIC', 'Sicily', 'IT-82'],
      'Sardegna': ['IT_SAR', 'Sardinia', 'IT-88'],
    };
    const hit = rMap[region];
    if (hit) return { key: hit[0], name: hit[1], iso, countryName: 'Italy', flagId: hit[2] };
    return { key: 'IT_LAZ', name: 'Lazio (Rome)', iso, countryName: 'Italy', flagId: 'IT-62' };
  }

  if (iso === 'ES') {
    const rMap = {
      'Ceuta': ['ES_AN', 'Andalusia', 'ES-AN'],
      'Melilla': ['ES_AN', 'Andalusia', 'ES-AN'],
      'Andalucía': ['ES_AN', 'Andalusia', 'ES-AN'],
      'Cataluña': ['ES_CT', 'Catalonia', 'ES-CT'],
      'País Vasco': ['ES_PV', 'Basque Country', 'ES-PV'],
      'Foral de Navarra': ['ES_NC', 'Navarre', 'ES-NC'],
      'Aragón': ['ES_AR', 'Aragon', 'ES-AR'],
      'La Rioja': ['ES_AR', 'Aragon', 'ES-AR'],
      'Castilla y León': ['ES_CL', 'Castile & León', 'ES-CL'],
      'Castilla-La Mancha': ['ES_CM', 'Castile-La Mancha', 'ES-CM'],
      'Comunidad de Madrid': ['ES_MD', 'Madrid', 'ES-MD'],
      'Galicia': ['ES_GA', 'Galicia', 'ES-GA'],
      'Valenciana': ['ES_VC', 'Valencia', 'ES-VC'],
      'Región de Murcia': ['ES_MC', 'Murcia', 'ES-MC'],
      'Principado de Asturias': ['ES_AS', 'Asturias', 'ES-AS'],
      'Cantabria': ['ES_CB', 'Cantabria', 'ES-CB'],
      'Extremadura': ['ES_EX', 'Extremadura', 'ES-EX'],
      'Islas Baleares': ['ES_IB', 'Balearic Islands', 'ES-IB'],
      'Islas Canarias': ['ES_CN', 'Canary Islands', 'ES-CN'],
    };
    const hit = rMap[region];
    if (hit) return { key: hit[0], name: hit[1], iso, countryName: 'Spain', flagId: hit[2] };
    return { key: 'ES_MD', name: 'Madrid', iso, countryName: 'Spain', flagId: 'ES-MD' };
  }

  return null;
}

// Deterministic k-means clustering for countries split into N spatial provinces
function clusterCountryFeatures(iso, items, k) {
  if (items.length <= k) {
    return items.map((it, idx) => ({
      item: it,
      key: it.sub ? it.sub.replace(/[^A-Z0-9]/gi, '_') : `${iso}_${idx}`,
      name: it.name || it.countryName,
      flagId: it.sub && flagById.has(it.sub) ? it.sub : iso,
    }));
  }

  // Deterministic initial seeds sorted by lon+lat quantile
  const sorted = items.slice().sort((a, b) => a.lon - b.lon || a.lat - b.lat);
  const centroids = [];
  for (let c = 0; c < k; c++) {
    const pick = sorted[Math.floor(((c + 0.5) * sorted.length) / k)];
    centroids.push({ lon: pick.lon, lat: pick.lat });
  }

  const assignments = new Array(items.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    for (let i = 0; i < items.length; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const dLon = (items[i].lon - centroids[c].lon) * Math.cos((items[i].lat * Math.PI) / 180);
        const dLat = items[i].lat - centroids[c].lat;
        const d = dLon * dLon + dLat * dLat;
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      assignments[i] = best;
    }
    const sums = Array.from({ length: k }, () => ({ lon: 0, lat: 0, n: 0 }));
    for (let i = 0; i < items.length; i++) {
      const c = assignments[i];
      sums[c].lon += items[i].lon;
      sums[c].lat += items[i].lat;
      sums[c].n += 1;
    }
    for (let c = 0; c < k; c++) {
      if (sums[c].n > 0) {
        centroids[c].lon = sums[c].lon / sums[c].n;
        centroids[c].lat = sums[c].lat / sums[c].n;
      }
    }
  }

  // Pick representative province name closest to each cluster centroid
  const clusterMeta = new Map();
  for (let c = 0; c < k; c++) {
    const members = items.filter((_, idx) => assignments[idx] === c);
    if (members.length === 0) continue;
    members.sort((a, b) => {
      const da = Math.hypot(a.lon - centroids[c].lon, a.lat - centroids[c].lat);
      const db = Math.hypot(b.lon - centroids[c].lon, b.lat - centroids[c].lat);
      return da - db;
    });
    const rep = members[0];
    clusterMeta.set(c, {
      key: `${iso}_R${c + 1}`,
      name: rep.name || `${rep.countryName} ${c + 1}`,
      flagId: rep.sub && flagById.has(rep.sub) ? rep.sub : iso,
    });
  }

  return items.map((it, idx) => {
    const cm = clusterMeta.get(assignments[idx]);
    return { item: it, key: cm.key, name: cm.name, flagId: cm.flagId };
  });
}

console.log('Reading Natural Earth 10m Admin-1 shapefile...');
const src = await shapefile.open(SHP_PATH, undefined, { encoding: 'utf-8' });
const directBucket = [];
const clusterBuckets = new Map();

while (true) {
  const res = await src.read();
  if (res.done) break;
  const feat = res.value;
  if (!feat.geometry) continue;
  const norm = normalizeRawFeature(feat.properties);
  if (!norm) continue;
  norm.geometry = feat.geometry;

  const dc = directClassify(norm);
  if (dc) {
    directBucket.push({ ...dc, item: norm });
  } else {
    if (!clusterBuckets.has(norm.iso)) clusterBuckets.set(norm.iso, []);
    clusterBuckets.get(norm.iso).push(norm);
  }
}

for (const [iso, items] of clusterBuckets.entries()) {
  const k = KMEANS_TARGETS[iso] ?? 1;
  if (k === 1) {
    for (const it of items) {
      directBucket.push({
        key: `${iso}_ALL`,
        name: it.countryName,
        iso,
        countryName: it.countryName,
        flagId: iso,
        item: it,
      });
    }
  } else {
    const clustered = clusterCountryFeatures(iso, items, k);
    for (const cl of clustered) {
      directBucket.push({
        key: cl.key,
        name: cl.name,
        iso,
        countryName: cl.item.countryName,
        flagId: cl.flagId,
        item: cl.item,
      });
    }
  }
}

// Deduplicate province names per country cleanly if two clusters picked same name
const seenNameByIso = new Map();
const rawFeatures = [];
const groupMeta = new Map();

for (const entry of directBucket) {
  rawFeatures.push({
    type: 'Feature',
    properties: { groupKey: entry.key },
    geometry: entry.item.geometry,
  });

  if (!groupMeta.has(entry.key)) {
    const usedSet = seenNameByIso.get(entry.iso) ?? new Set();
    let finalName = entry.name;
    if (usedSet.has(finalName)) {
      finalName = `${finalName} (${entry.key.split('_').pop()})`;
    }
    usedSet.add(finalName);
    seenNameByIso.set(entry.iso, usedSet);

    groupMeta.set(entry.key, {
      id: entry.key,
      name: finalName,
      countryIso2: entry.iso,
      countryName: entry.countryName,
      flagHint: entry.flagId,
      lats: [entry.item.lat],
      lons: [entry.item.lon],
      count: 1,
    });
  } else {
    const m = groupMeta.get(entry.key);
    m.lats.push(entry.item.lat);
    m.lons.push(entry.item.lon);
    m.count += 1;
  }
}

console.log('Raw features kept:', rawFeatures.length, 'Grouped provinces:', groupMeta.size);

// Build topology & simplify while keeping compact size + clean borders
const rawTopo = topojsonServer.topology({ raw: { type: 'FeatureCollection', features: rawFeatures } }, 1e5);
const presimplified = topojsonSimplify.presimplify(rawTopo);
const minWeight = topojsonSimplify.quantile(presimplified, 0.12);
const simplified = topojsonSimplify.simplify(presimplified, minWeight);

const byGroupKey = new Map();
for (const g of simplified.objects.raw.geometries) {
  const k = g.properties.groupKey;
  if (!byGroupKey.has(k)) byGroupKey.set(k, []);
  byGroupKey.get(k).push(g);
}

const millerTest = geoProjection((lambda, phi) => [
  lambda,
  1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi)),
]).fitExtent([[14, 14], [1586, 866]], { type: 'Sphere' });
const pathGen = geoPath(millerTest);

const mergedGeometries = [];
const matchedFlags = new Map();

for (const [key, geoms] of byGroupKey.entries()) {
  const meta = groupMeta.get(key);
  const mergedArcGeom = topojsonClient.mergeArcs(simplified, geoms);
  if (!mergedArcGeom || !mergedArcGeom.arcs || mergedArcGeom.arcs.length === 0) continue;

  const avgLat = meta.lats.reduce((a, b) => a + b, 0) / meta.lats.length;
  const avgLon = meta.lons.reduce((a, b) => a + b, 0) / meta.lons.length;
  const continent = inferContinent(meta.countryIso2, avgLat, avgLon);
  const terrain = inferTerrain(meta.name, avgLat, continent);

  let regionFlagId = undefined;
  if (meta.flagHint && meta.flagHint !== meta.countryIso2 && flagById.has(meta.flagHint)) {
    regionFlagId = meta.flagHint;
  } else {
    const byName = flagByLowerName.get(meta.name.toLowerCase());
    if (byName) regionFlagId = byName;
  }
  if (regionFlagId && flagById.has(regionFlagId)) {
    matchedFlags.set(regionFlagId, flagById.get(regionFlagId));
  }

  const testGeo = topojsonClient.feature(simplified, mergedArcGeom);
  const area = pathGen.area(testGeo);
  if (!Number.isFinite(area) || area < 0.04) continue;

  const isUrban = terrain === 'urban';
  const baseEconomy = Math.min(12, Math.max(2, Math.round(2.5 + Math.sqrt(area) * 0.22 + (isUrban ? 3 : 0))));
  const baseManpower = Math.min(10, Math.max(2, Math.round(2 + Math.sqrt(area) * 0.2 + (isUrban ? 2 : 0))));

  mergedGeometries.push({
    ...mergedArcGeom,
    id: key,
    properties: {
      id: key,
      name: meta.name,
      countryIso2: meta.countryIso2,
      countryName: meta.countryName,
      continent,
      terrain,
      ...(regionFlagId ? { regionFlagId } : {}),
      baseEconomy,
      baseManpower,
      lat: Number(avgLat.toFixed(3)),
      lon: Number(avgLon.toFixed(3)),
    },
  });
}

const finalTopoRaw = {
  type: 'Topology',
  transform: simplified.transform,
  arcs: simplified.arcs,
  objects: {
    provinces: {
      type: 'GeometryCollection',
      geometries: mergedGeometries,
    },
  },
};

const usedArcIdx = new Set();
function collectArcs(arcs) {
  for (const item of arcs) {
    if (Array.isArray(item)) collectArcs(item);
    else if (typeof item === 'number') usedArcIdx.add(item < 0 ? ~item : item);
  }
}
for (const g of finalTopoRaw.objects.provinces.geometries) {
  if (g.arcs) collectArcs(g.arcs);
}
const arcRemap = new Map();
const prunedArcs = [];
for (const oldIdx of Array.from(usedArcIdx).sort((a, b) => a - b)) {
  arcRemap.set(oldIdx, prunedArcs.length);
  prunedArcs.push(finalTopoRaw.arcs[oldIdx]);
}
function remapArcs(arcs) {
  return arcs.map((item) => {
    if (Array.isArray(item)) return remapArcs(item);
    const neg = item < 0;
    const mapped = arcRemap.get(neg ? ~item : item);
    return neg ? ~mapped : mapped;
  });
}
for (const g of finalTopoRaw.objects.provinces.geometries) {
  if (g.arcs) g.arcs = remapArcs(g.arcs);
}
finalTopoRaw.arcs = prunedArcs;

const cleanTopo = topojsonClient.quantize(finalTopoRaw, 1e4);
for (const g of cleanTopo.objects.provinces.geometries) {
  g.id = g.properties.id;
}

const serialized = JSON.stringify(cleanTopo);
fs.writeFileSync(OUT_TOPO_PATH, serialized);

console.log(
  `Wrote ${OUT_TOPO_PATH}: ${cleanTopo.objects.provinces.geometries.length} provinces, ${(serialized.length / 1024).toFixed(1)} KB, matched ${matchedFlags.size} subdivision flags`
);

// Merge newly matched subdivision flags into curatedFlags.ts
const existingCuratedRaw = fs.readFileSync(OUT_CURATED_PATH, 'utf8');
const arrMatch = existingCuratedRaw.match(/export const CURATED_FLAGS: FlagIndexEntry\[\] = (\[[\s\S]*?\]);/);
if (arrMatch) {
  const existingArr = JSON.parse(arrMatch[1]);
  const map = new Map(existingArr.map((f) => [f.id, f]));
  for (const [id, f] of matchedFlags.entries()) {
    if (!map.has(id)) {
      map.set(id, {
        id: f.id,
        name: f.name,
        type: f.type,
        region: f.region,
        colors: f.colors,
        features: f.features,
        t: f.t,
        rev: f.rev,
      });
    }
  }
  const updatedArr = Array.from(map.values());
  const tsOut = `import type { FlagIndexEntry } from '../services/flagService';

// Verified entries extracted directly from niemela/flags (flags.json)
export const CURATED_FLAGS: FlagIndexEntry[] = ${JSON.stringify(updatedArr, null, 2)};

export const CURATED_FLAG_MAP: Record<string, FlagIndexEntry> = Object.fromEntries(
  CURATED_FLAGS.map((f) => [f.id, f])
);
`;
  fs.writeFileSync(OUT_CURATED_PATH, tsOut);
  console.log('Updated curatedFlags.ts to', updatedArr.length, 'verified flags');
}
