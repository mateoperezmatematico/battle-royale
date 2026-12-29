export interface SeaZoneDef {
  id: string;
  name: string;
  lon: number;
  lat: number;
  neighbors: string[];
}

export const LANDLOCKED_ISOS = new Set<string>([
  'CH', 'AT', 'CZ', 'SK', 'HU', 'LU', 'BY', 'MD', 'RS', 'MK', 'XK',
  'AM', 'AZ', 'KZ', 'UZ', 'TM', 'KG', 'TJ', 'AF', 'NP', 'BT', 'LA',
  'MN', 'BO', 'PY', 'ML', 'NE', 'TD', 'BF', 'CF', 'SS', 'ET', 'UG',
  'RW', 'BI', 'ZM', 'ZW', 'MW', 'BW', 'LS', 'SZ',
]);

// 72 named single-occupant strategic sea zones covering every ocean, sea, and strait
export const SEA_ZONE_DEFS: SeaZoneDef[] = [
  // === ARCTIC & NORTHERN SEAS (5) ===
  {
    id: 'SEA_BEAUFORT_CHUKCHI',
    name: 'Beaufort & Chukchi Sea',
    lon: -145,
    lat: 72,
    neighbors: ['SEA_BERING', 'SEA_BAFFIN_DAVIS', 'SEA_KARA_LAPTEV'],
  },
  {
    id: 'SEA_BAFFIN_DAVIS',
    name: 'Baffin Bay & Davis Strait',
    lon: -63,
    lat: 69,
    neighbors: ['SEA_BEAUFORT_CHUKCHI', 'SEA_HUDSON_BAY', 'SEA_LABRADOR', 'SEA_GREENLAND_NORWEGIAN'],
  },
  {
    id: 'SEA_GREENLAND_NORWEGIAN',
    name: 'Greenland & Norwegian Sea',
    lon: -2,
    lat: 70,
    neighbors: ['SEA_BAFFIN_DAVIS', 'SEA_ICELAND_IRMINGER', 'SEA_NORTH_SEA', 'SEA_BARENTS'],
  },
  {
    id: 'SEA_BARENTS',
    name: 'Barents Sea',
    lon: 36,
    lat: 72,
    neighbors: ['SEA_GREENLAND_NORWEGIAN', 'SEA_KARA_LAPTEV'],
  },
  {
    id: 'SEA_KARA_LAPTEV',
    name: 'Kara & Laptev Sea',
    lon: 95,
    lat: 74,
    neighbors: ['SEA_BARENTS', 'SEA_BEAUFORT_CHUKCHI', 'SEA_BERING'],
  },

  // === EUROPEAN SEAS (13) ===
  {
    id: 'SEA_NORTH_SEA',
    name: 'North Sea',
    lon: 3.5,
    lat: 56.5,
    neighbors: ['SEA_GREENLAND_NORWEGIAN', 'SEA_ICELAND_IRMINGER', 'SEA_IRISH_CELTIC', 'SEA_ENGLISH_CHANNEL', 'SEA_KATTEGAT_SKAGERRAK'],
  },
  {
    id: 'SEA_KATTEGAT_SKAGERRAK',
    name: 'Skagerrak & Kattegat',
    lon: 10.6,
    lat: 57.6,
    neighbors: ['SEA_NORTH_SEA', 'SEA_BALTIC_SOUTH'],
  },
  {
    id: 'SEA_BALTIC_SOUTH',
    name: 'Southern Baltic Sea',
    lon: 17.5,
    lat: 55.6,
    neighbors: ['SEA_KATTEGAT_SKAGERRAK', 'SEA_BALTIC_NORTH'],
  },
  {
    id: 'SEA_BALTIC_NORTH',
    name: 'Gulf of Finland & Bothnia',
    lon: 21.5,
    lat: 60.5,
    neighbors: ['SEA_BALTIC_SOUTH'],
  },
  {
    id: 'SEA_IRISH_CELTIC',
    name: 'Irish & Celtic Sea',
    lon: -8.5,
    lat: 52.0,
    neighbors: ['SEA_ICELAND_IRMINGER', 'SEA_MID_NORTH_ATLANTIC', 'SEA_NORTH_SEA', 'SEA_ENGLISH_CHANNEL', 'SEA_BAY_BISCAY'],
  },
  {
    id: 'SEA_ENGLISH_CHANNEL',
    name: 'English Channel',
    lon: -2.0,
    lat: 49.9,
    neighbors: ['SEA_NORTH_SEA', 'SEA_IRISH_CELTIC', 'SEA_BAY_BISCAY'],
  },
  {
    id: 'SEA_BAY_BISCAY',
    name: 'Bay of Biscay',
    lon: -6.0,
    lat: 45.2,
    neighbors: ['SEA_IRISH_CELTIC', 'SEA_ENGLISH_CHANNEL', 'SEA_MID_NORTH_ATLANTIC', 'SEA_AZORES_PORTUGAL'],
  },
  {
    id: 'SEA_ALBORAN_BALEARIC',
    name: 'Alboran & Balearic Sea',
    lon: 2.0,
    lat: 38.6,
    neighbors: ['SEA_AZORES_PORTUGAL', 'SEA_TYRRHENIAN_LIGURIAN'],
  },
  {
    id: 'SEA_TYRRHENIAN_LIGURIAN',
    name: 'Tyrrhenian & Ligurian Sea',
    lon: 11.2,
    lat: 40.5,
    neighbors: ['SEA_ALBORAN_BALEARIC', 'SEA_IONIAN'],
  },
  {
    id: 'SEA_ADRIATIC',
    name: 'Adriatic Sea',
    lon: 16.0,
    lat: 43.2,
    neighbors: ['SEA_IONIAN'],
  },
  {
    id: 'SEA_IONIAN',
    name: 'Ionian Sea',
    lon: 18.2,
    lat: 36.2,
    neighbors: ['SEA_TYRRHENIAN_LIGURIAN', 'SEA_ADRIATIC', 'SEA_AEGEAN_LEVANT'],
  },
  {
    id: 'SEA_AEGEAN_LEVANT',
    name: 'Aegean & Levantine Sea',
    lon: 28.5,
    lat: 35.0,
    neighbors: ['SEA_IONIAN', 'SEA_BLACK_SEA', 'SEA_RED_SEA_N'],
  },
  {
    id: 'SEA_BLACK_SEA',
    name: 'Black Sea',
    lon: 34.0,
    lat: 43.4,
    neighbors: ['SEA_AEGEAN_LEVANT'],
  },

  // === NORTH / CENTRAL ATLANTIC & CARIBBEAN (15) ===
  {
    id: 'SEA_HUDSON_BAY',
    name: 'Hudson Bay',
    lon: -84,
    lat: 60,
    neighbors: ['SEA_BAFFIN_DAVIS', 'SEA_LABRADOR'],
  },
  {
    id: 'SEA_LABRADOR',
    name: 'Labrador Sea',
    lon: -54,
    lat: 56,
    neighbors: ['SEA_BAFFIN_DAVIS', 'SEA_HUDSON_BAY', 'SEA_GULF_ST_LAWRENCE', 'SEA_ICELAND_IRMINGER'],
  },
  {
    id: 'SEA_GULF_ST_LAWRENCE',
    name: 'Gulf of St. Lawrence',
    lon: -61,
    lat: 47.5,
    neighbors: ['SEA_LABRADOR', 'SEA_MID_NORTH_ATLANTIC', 'SEA_SARGASSO_WEST'],
  },
  {
    id: 'SEA_ICELAND_IRMINGER',
    name: 'Iceland & Irminger Sea',
    lon: -25,
    lat: 61,
    neighbors: ['SEA_GREENLAND_NORWEGIAN', 'SEA_LABRADOR', 'SEA_MID_NORTH_ATLANTIC', 'SEA_IRISH_CELTIC', 'SEA_NORTH_SEA'],
  },
  {
    id: 'SEA_MID_NORTH_ATLANTIC',
    name: 'Mid North Atlantic',
    lon: -33,
    lat: 46,
    neighbors: ['SEA_ICELAND_IRMINGER', 'SEA_GULF_ST_LAWRENCE', 'SEA_SARGASSO_WEST', 'SEA_SARGASSO_EAST', 'SEA_AZORES_PORTUGAL', 'SEA_BAY_BISCAY', 'SEA_IRISH_CELTIC'],
  },
  {
    id: 'SEA_AZORES_PORTUGAL',
    name: 'Portuguese & Azores Sea',
    lon: -15,
    lat: 38.5,
    neighbors: ['SEA_BAY_BISCAY', 'SEA_MID_NORTH_ATLANTIC', 'SEA_SARGASSO_EAST', 'SEA_CANARY_CAPE_VERDE', 'SEA_ALBORAN_BALEARIC'],
  },
  {
    id: 'SEA_SARGASSO_WEST',
    name: 'American Seaboard & Sargasso',
    lon: -70,
    lat: 34,
    neighbors: ['SEA_GULF_ST_LAWRENCE', 'SEA_MID_NORTH_ATLANTIC', 'SEA_SARGASSO_EAST', 'SEA_GULF_MEXICO_E', 'SEA_CARIBBEAN_W'],
  },
  {
    id: 'SEA_SARGASSO_EAST',
    name: 'Eastern Sargasso Sea',
    lon: -46,
    lat: 28,
    neighbors: ['SEA_MID_NORTH_ATLANTIC', 'SEA_SARGASSO_WEST', 'SEA_AZORES_PORTUGAL', 'SEA_CANARY_CAPE_VERDE', 'SEA_CENTRAL_ATLANTIC', 'SEA_CARIBBEAN_E'],
  },
  {
    id: 'SEA_GULF_MEXICO_W',
    name: 'Western Gulf of Mexico',
    lon: -94,
    lat: 24,
    neighbors: ['SEA_GULF_MEXICO_E'],
  },
  {
    id: 'SEA_GULF_MEXICO_E',
    name: 'Florida & East Gulf',
    lon: -84,
    lat: 25.5,
    neighbors: ['SEA_GULF_MEXICO_W', 'SEA_SARGASSO_WEST', 'SEA_CARIBBEAN_W'],
  },
  {
    id: 'SEA_CARIBBEAN_W',
    name: 'Western Caribbean Sea',
    lon: -79,
    lat: 16.5,
    neighbors: ['SEA_SARGASSO_WEST', 'SEA_GULF_MEXICO_E', 'SEA_CARIBBEAN_E', 'SEA_EAST_PACIFIC_N'],
  },
  {
    id: 'SEA_CARIBBEAN_E',
    name: 'Eastern Caribbean & Antilles',
    lon: -64,
    lat: 15,
    neighbors: ['SEA_SARGASSO_EAST', 'SEA_CARIBBEAN_W', 'SEA_GUIANA_BASIN', 'SEA_CENTRAL_ATLANTIC'],
  },
  {
    id: 'SEA_CANARY_CAPE_VERDE',
    name: 'Canary & Cape Verde Basin',
    lon: -20,
    lat: 21,
    neighbors: ['SEA_AZORES_PORTUGAL', 'SEA_SARGASSO_EAST', 'SEA_CENTRAL_ATLANTIC', 'SEA_GULF_GUINEA'],
  },
  {
    id: 'SEA_CENTRAL_ATLANTIC',
    name: 'Central Equatorial Atlantic',
    lon: -28,
    lat: 7,
    neighbors: ['SEA_SARGASSO_EAST', 'SEA_CANARY_CAPE_VERDE', 'SEA_CARIBBEAN_E', 'SEA_GUIANA_BASIN', 'SEA_BRAZIL_NORTH', 'SEA_GULF_GUINEA'],
  },
  {
    id: 'SEA_GUIANA_BASIN',
    name: 'Guiana & Amazon Basin',
    lon: -49,
    lat: 7,
    neighbors: ['SEA_CARIBBEAN_E', 'SEA_CENTRAL_ATLANTIC', 'SEA_BRAZIL_NORTH'],
  },

  // === SOUTH ATLANTIC (6) ===
  {
    id: 'SEA_GULF_GUINEA',
    name: 'Gulf of Guinea',
    lon: 1,
    lat: 1,
    neighbors: ['SEA_CANARY_CAPE_VERDE', 'SEA_CENTRAL_ATLANTIC', 'SEA_BRAZIL_NORTH', 'SEA_ANGOLA_CONGO'],
  },
  {
    id: 'SEA_BRAZIL_NORTH',
    name: 'North Brazil Current',
    lon: -30,
    lat: -10,
    neighbors: ['SEA_GUIANA_BASIN', 'SEA_CENTRAL_ATLANTIC', 'SEA_GULF_GUINEA', 'SEA_ANGOLA_CONGO', 'SEA_BRAZIL_SOUTH'],
  },
  {
    id: 'SEA_BRAZIL_SOUTH',
    name: 'South Brazil Basin',
    lon: -38,
    lat: -28,
    neighbors: ['SEA_BRAZIL_NORTH', 'SEA_ANGOLA_CONGO', 'SEA_CAPE_BASIN', 'SEA_ARGENTINE_SCOTIA'],
  },
  {
    id: 'SEA_ANGOLA_CONGO',
    name: 'Angola & Congo Basin',
    lon: 4,
    lat: -16,
    neighbors: ['SEA_GULF_GUINEA', 'SEA_BRAZIL_NORTH', 'SEA_BRAZIL_SOUTH', 'SEA_CAPE_BASIN'],
  },
  {
    id: 'SEA_CAPE_BASIN',
    name: 'Cape of Good Hope',
    lon: 10,
    lat: -36,
    neighbors: ['SEA_ANGOLA_CONGO', 'SEA_BRAZIL_SOUTH', 'SEA_ARGENTINE_SCOTIA', 'SEA_MOZAMBIQUE_S', 'SEA_INDIAN_SW'],
  },
  {
    id: 'SEA_ARGENTINE_SCOTIA',
    name: 'River Plate & Scotia Sea',
    lon: -56,
    lat: -45,
    neighbors: ['SEA_BRAZIL_SOUTH', 'SEA_CAPE_BASIN', 'SEA_SOUTH_PACIFIC_E'],
  },

  // === RED SEA, GULF & INDIAN OCEAN (13) ===
  {
    id: 'SEA_RED_SEA_N',
    name: 'Northern Red Sea & Suez',
    lon: 36.5,
    lat: 23.5,
    neighbors: ['SEA_AEGEAN_LEVANT', 'SEA_RED_SEA_S'],
  },
  {
    id: 'SEA_RED_SEA_S',
    name: 'Bab-el-Mandeb & Gulf of Aden',
    lon: 46,
    lat: 12.5,
    neighbors: ['SEA_RED_SEA_N', 'SEA_ARABIAN_N', 'SEA_SOMALI_BASIN'],
  },
  {
    id: 'SEA_PERSIAN_GULF',
    name: 'Persian Gulf',
    lon: 51.5,
    lat: 26.2,
    neighbors: ['SEA_ARABIAN_N'],
  },
  {
    id: 'SEA_ARABIAN_N',
    name: 'Northern Arabian Sea',
    lon: 63,
    lat: 19,
    neighbors: ['SEA_RED_SEA_S', 'SEA_PERSIAN_GULF', 'SEA_ARABIAN_S'],
  },
  {
    id: 'SEA_ARABIAN_S',
    name: 'Malabar & Laccadive Sea',
    lon: 70,
    lat: 6,
    neighbors: ['SEA_ARABIAN_N', 'SEA_SOMALI_BASIN', 'SEA_INDIAN_NW', 'SEA_BAY_BENGAL_N'],
  },
  {
    id: 'SEA_SOMALI_BASIN',
    name: 'Somali Basin & Swahili Coast',
    lon: 49,
    lat: -3,
    neighbors: ['SEA_RED_SEA_S', 'SEA_ARABIAN_S', 'SEA_INDIAN_NW', 'SEA_MOZAMBIQUE_N'],
  },
  {
    id: 'SEA_MOZAMBIQUE_N',
    name: 'North Mozambique Channel',
    lon: 42.5,
    lat: -14,
    neighbors: ['SEA_SOMALI_BASIN', 'SEA_INDIAN_NW', 'SEA_MOZAMBIQUE_S'],
  },
  {
    id: 'SEA_MOZAMBIQUE_S',
    name: 'South Mozambique & Natal',
    lon: 39,
    lat: -27,
    neighbors: ['SEA_MOZAMBIQUE_N', 'SEA_CAPE_BASIN', 'SEA_INDIAN_SW'],
  },
  {
    id: 'SEA_INDIAN_NW',
    name: 'Central Indian Ocean',
    lon: 72,
    lat: -14,
    neighbors: ['SEA_ARABIAN_S', 'SEA_SOMALI_BASIN', 'SEA_MOZAMBIQUE_N', 'SEA_INDIAN_SW', 'SEA_BAY_BENGAL_N', 'SEA_JAVA_SUMATRA', 'SEA_INDIAN_SE'],
  },
  {
    id: 'SEA_INDIAN_SW',
    name: 'Southern Indian Ocean',
    lon: 64,
    lat: -40,
    neighbors: ['SEA_CAPE_BASIN', 'SEA_MOZAMBIQUE_S', 'SEA_INDIAN_NW', 'SEA_INDIAN_SE'],
  },
  {
    id: 'SEA_BAY_BENGAL_N',
    name: 'Bay of Bengal',
    lon: 87,
    lat: 13,
    neighbors: ['SEA_ARABIAN_S', 'SEA_INDIAN_NW', 'SEA_ANDAMAN_MALACCA'],
  },
  {
    id: 'SEA_ANDAMAN_MALACCA',
    name: 'Andaman Sea & Malacca',
    lon: 97,
    lat: 8,
    neighbors: ['SEA_BAY_BENGAL_N', 'SEA_JAVA_SUMATRA', 'SEA_SOUTH_CHINA_S'],
  },
  {
    id: 'SEA_INDIAN_SE',
    name: 'Great Australian Bight',
    lon: 112,
    lat: -32,
    neighbors: ['SEA_INDIAN_NW', 'SEA_INDIAN_SW', 'SEA_JAVA_SUMATRA', 'SEA_TASMAN_NZ'],
  },

  // === EAST / SOUTHEAST ASIA & OCEANIA (12) ===
  {
    id: 'SEA_JAVA_SUMATRA',
    name: 'Java & Sumatra Sea',
    lon: 108,
    lat: -8,
    neighbors: ['SEA_ANDAMAN_MALACCA', 'SEA_INDIAN_NW', 'SEA_INDIAN_SE', 'SEA_BANDA_ARAFURA', 'SEA_SOUTH_CHINA_S'],
  },
  {
    id: 'SEA_BANDA_ARAFURA',
    name: 'Banda, Timor & Arafura Sea',
    lon: 129,
    lat: -7,
    neighbors: ['SEA_JAVA_SUMATRA', 'SEA_SOUTH_CHINA_S', 'SEA_PHILIPPINE_W', 'SEA_CORAL_SEA'],
  },
  {
    id: 'SEA_SOUTH_CHINA_S',
    name: 'South China Sea (South)',
    lon: 111,
    lat: 7,
    neighbors: ['SEA_ANDAMAN_MALACCA', 'SEA_JAVA_SUMATRA', 'SEA_BANDA_ARAFURA', 'SEA_SOUTH_CHINA_N'],
  },
  {
    id: 'SEA_SOUTH_CHINA_N',
    name: 'South China Sea (North)',
    lon: 116,
    lat: 18,
    neighbors: ['SEA_SOUTH_CHINA_S', 'SEA_PHILIPPINE_W', 'SEA_EAST_CHINA'],
  },
  {
    id: 'SEA_EAST_CHINA',
    name: 'East China Sea',
    lon: 125.5,
    lat: 29,
    neighbors: ['SEA_SOUTH_CHINA_N', 'SEA_YELLOW_SEA', 'SEA_SEA_OF_JAPAN', 'SEA_PHILIPPINE_W'],
  },
  {
    id: 'SEA_YELLOW_SEA',
    name: 'Yellow & Bohai Sea',
    lon: 122.5,
    lat: 36,
    neighbors: ['SEA_EAST_CHINA'],
  },
  {
    id: 'SEA_SEA_OF_JAPAN',
    name: 'Sea of Japan',
    lon: 135,
    lat: 40,
    neighbors: ['SEA_EAST_CHINA', 'SEA_OKHOTSK', 'SEA_NW_PACIFIC'],
  },
  {
    id: 'SEA_OKHOTSK',
    name: 'Sea of Okhotsk',
    lon: 149,
    lat: 53,
    neighbors: ['SEA_SEA_OF_JAPAN', 'SEA_BERING', 'SEA_NW_PACIFIC'],
  },
  {
    id: 'SEA_PHILIPPINE_W',
    name: 'West Philippine Sea',
    lon: 130,
    lat: 15,
    neighbors: ['SEA_BANDA_ARAFURA', 'SEA_SOUTH_CHINA_N', 'SEA_EAST_CHINA', 'SEA_PHILIPPINE_E'],
  },
  {
    id: 'SEA_PHILIPPINE_E',
    name: 'Marianas & Micronesia',
    lon: 148,
    lat: 16,
    neighbors: ['SEA_PHILIPPINE_W', 'SEA_NW_PACIFIC', 'SEA_CENTRAL_PACIFIC_N', 'SEA_CORAL_SEA'],
  },
  {
    id: 'SEA_CORAL_SEA',
    name: 'Coral Sea & Melanesia',
    lon: 158,
    lat: -15,
    neighbors: ['SEA_BANDA_ARAFURA', 'SEA_PHILIPPINE_E', 'SEA_TASMAN_NZ', 'SEA_CENTRAL_PACIFIC_S'],
  },
  {
    id: 'SEA_TASMAN_NZ',
    name: 'Tasman Sea & New Zealand',
    lon: 163,
    lat: -38,
    neighbors: ['SEA_INDIAN_SE', 'SEA_CORAL_SEA', 'SEA_CENTRAL_PACIFIC_S'],
  },

  // === PACIFIC OCEAN (8) ===
  {
    id: 'SEA_BERING',
    name: 'Bering Sea',
    lon: 174,
    lat: 57,
    neighbors: ['SEA_BEAUFORT_CHUKCHI', 'SEA_KARA_LAPTEV', 'SEA_OKHOTSK', 'SEA_NW_PACIFIC', 'SEA_GULF_ALASKA'],
  },
  {
    id: 'SEA_GULF_ALASKA',
    name: 'Gulf of Alaska',
    lon: -146,
    lat: 55,
    neighbors: ['SEA_BERING', 'SEA_NE_PACIFIC'],
  },
  {
    id: 'SEA_NW_PACIFIC',
    name: 'North-West Pacific',
    lon: 158,
    lat: 37,
    neighbors: ['SEA_SEA_OF_JAPAN', 'SEA_OKHOTSK', 'SEA_BERING', 'SEA_PHILIPPINE_E', 'SEA_CENTRAL_PACIFIC_N', 'SEA_NE_PACIFIC'],
  },
  {
    id: 'SEA_NE_PACIFIC',
    name: 'North-East Pacific',
    lon: -135,
    lat: 38,
    neighbors: ['SEA_GULF_ALASKA', 'SEA_NW_PACIFIC', 'SEA_CENTRAL_PACIFIC_N', 'SEA_EAST_PACIFIC_N'],
  },
  {
    id: 'SEA_CENTRAL_PACIFIC_N',
    name: 'Hawaiian & Central Pacific',
    lon: -162,
    lat: 16,
    neighbors: ['SEA_PHILIPPINE_E', 'SEA_NW_PACIFIC', 'SEA_NE_PACIFIC', 'SEA_EAST_PACIFIC_N', 'SEA_CENTRAL_PACIFIC_S'],
  },
  {
    id: 'SEA_EAST_PACIFIC_N',
    name: 'Eastern Pacific & Panama',
    lon: -102,
    lat: 7,
    neighbors: ['SEA_CARIBBEAN_W', 'SEA_NE_PACIFIC', 'SEA_CENTRAL_PACIFIC_N', 'SEA_CENTRAL_PACIFIC_S', 'SEA_SOUTH_PACIFIC_E'],
  },
  {
    id: 'SEA_CENTRAL_PACIFIC_S',
    name: 'Polynesia & South-West Pacific',
    lon: -158,
    lat: -24,
    neighbors: ['SEA_CORAL_SEA', 'SEA_TASMAN_NZ', 'SEA_CENTRAL_PACIFIC_N', 'SEA_EAST_PACIFIC_N', 'SEA_SOUTH_PACIFIC_E'],
  },
  {
    id: 'SEA_SOUTH_PACIFIC_E',
    name: 'South-East Pacific & Humboldt',
    lon: -92,
    lat: -32,
    neighbors: ['SEA_EAST_PACIFIC_N', 'SEA_CENTRAL_PACIFIC_S', 'SEA_ARGENTINE_SCOTIA'],
  },
];

// Sutherland-Hodgman half-plane clip returning a Voronoi polygon SVG path for seedIdx
export function buildVoronoiCell(
  seedIdx: number,
  seeds: [number, number][],
  width: number,
  height: number
): string {
  const [sx, sy] = seeds[seedIdx];
  let poly: [number, number][] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];

  for (let j = 0; j < seeds.length; j++) {
    if (j === seedIdx || poly.length === 0) continue;
    const [ox, oy] = seeds[j];
    const nx = ox - sx;
    const ny = oy - sy;
    const midX = (sx + ox) * 0.5;
    const midY = (sy + oy) * 0.5;

    const isInside = (p: [number, number]) => (p[0] - midX) * nx + (p[1] - midY) * ny <= 0;
    const intersect = (a: [number, number], b: [number, number]): [number, number] => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const denom = dx * nx + dy * ny;
      if (Math.abs(denom) < 1e-9) return a;
      const t = ((midX - a[0]) * nx + (midY - a[1]) * ny) / denom;
      return [a[0] + dx * t, a[1] + dy * t];
    };

    const nextPoly: [number, number][] = [];
    for (let i = 0; i < poly.length; i++) {
      const cur = poly[i];
      const prev = poly[(i + poly.length - 1) % poly.length];
      const curIn = isInside(cur);
      const prevIn = isInside(prev);
      if (curIn) {
        if (!prevIn) nextPoly.push(intersect(prev, cur));
        nextPoly.push(cur);
      } else if (prevIn) {
        nextPoly.push(intersect(prev, cur));
      }
    }
    poly = nextPoly;
  }

  if (poly.length < 3) return '';
  return (
    'M' +
    poly.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') +
    'Z'
  );
}
