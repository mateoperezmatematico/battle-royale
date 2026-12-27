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

// 36 named strategic sea zones covering every ocean, sea, and strait
export const SEA_ZONE_DEFS: SeaZoneDef[] = [
  // Arctic & North Atlantic
  {
    id: 'SEA_ARCTIC_WEST',
    name: 'Western Arctic Sea',
    lon: -55,
    lat: 74,
    neighbors: ['SEA_HUDSON_LABRADOR', 'SEA_NORTH_ATLANTIC', 'SEA_ARCTIC_EAST', 'SEA_NE_PACIFIC'],
  },
  {
    id: 'SEA_ARCTIC_EAST',
    name: 'Barents & Kara Sea',
    lon: 52,
    lat: 74,
    neighbors: ['SEA_ARCTIC_WEST', 'SEA_NORTH_SEA', 'SEA_NW_PACIFIC'],
  },
  {
    id: 'SEA_HUDSON_LABRADOR',
    name: 'Labrador & Hudson Sea',
    lon: -60,
    lat: 56,
    neighbors: ['SEA_ARCTIC_WEST', 'SEA_NORTH_ATLANTIC', 'SEA_SARGASSO'],
  },
  {
    id: 'SEA_NORTH_ATLANTIC',
    name: 'North Atlantic',
    lon: -26,
    lat: 56,
    neighbors: ['SEA_ARCTIC_WEST', 'SEA_HUDSON_LABRADOR', 'SEA_SARGASSO', 'SEA_CENTRAL_ATLANTIC', 'SEA_ENGLISH_CHANNEL', 'SEA_NORTH_SEA'],
  },
  {
    id: 'SEA_NORTH_SEA',
    name: 'North Sea',
    lon: 3,
    lat: 57,
    neighbors: ['SEA_ARCTIC_EAST', 'SEA_NORTH_ATLANTIC', 'SEA_ENGLISH_CHANNEL', 'SEA_BALTIC'],
  },
  {
    id: 'SEA_BALTIC',
    name: 'Baltic Sea',
    lon: 19,
    lat: 58.5,
    neighbors: ['SEA_NORTH_SEA'],
  },
  {
    id: 'SEA_ENGLISH_CHANNEL',
    name: 'English Channel & Biscay',
    lon: -6,
    lat: 48,
    neighbors: ['SEA_NORTH_ATLANTIC', 'SEA_NORTH_SEA', 'SEA_CENTRAL_ATLANTIC', 'SEA_WEST_MED'],
  },

  // Mediterranean & Black Sea
  {
    id: 'SEA_WEST_MED',
    name: 'Western Mediterranean',
    lon: 6,
    lat: 39.5,
    neighbors: ['SEA_ENGLISH_CHANNEL', 'SEA_CENTRAL_ATLANTIC', 'SEA_EAST_MED'],
  },
  {
    id: 'SEA_EAST_MED',
    name: 'Eastern Mediterranean',
    lon: 24,
    lat: 35,
    neighbors: ['SEA_WEST_MED', 'SEA_BLACK_SEA', 'SEA_RED_SEA'],
  },
  {
    id: 'SEA_BLACK_SEA',
    name: 'Black Sea',
    lon: 34,
    lat: 43.2,
    neighbors: ['SEA_EAST_MED'],
  },

  // Western & Central Atlantic / Caribbean
  {
    id: 'SEA_SARGASSO',
    name: 'Western Atlantic & Sargasso',
    lon: -63,
    lat: 35,
    neighbors: ['SEA_HUDSON_LABRADOR', 'SEA_NORTH_ATLANTIC', 'SEA_CENTRAL_ATLANTIC', 'SEA_GULF_MEXICO', 'SEA_CARIBBEAN'],
  },
  {
    id: 'SEA_GULF_MEXICO',
    name: 'Gulf of Mexico',
    lon: -90,
    lat: 25,
    neighbors: ['SEA_SARGASSO', 'SEA_CARIBBEAN'],
  },
  {
    id: 'SEA_CARIBBEAN',
    name: 'Caribbean Sea',
    lon: -73,
    lat: 16,
    neighbors: ['SEA_SARGASSO', 'SEA_GULF_MEXICO', 'SEA_CENTRAL_ATLANTIC', 'SEA_EAST_PACIFIC'],
  },
  {
    id: 'SEA_CENTRAL_ATLANTIC',
    name: 'Central Atlantic',
    lon: -28,
    lat: 23,
    neighbors: ['SEA_NORTH_ATLANTIC', 'SEA_ENGLISH_CHANNEL', 'SEA_WEST_MED', 'SEA_SARGASSO', 'SEA_CARIBBEAN', 'SEA_GULF_GUINEA', 'SEA_SOUTH_ATLANTIC_W'],
  },
  {
    id: 'SEA_GULF_GUINEA',
    name: 'Gulf of Guinea',
    lon: 1,
    lat: -1,
    neighbors: ['SEA_CENTRAL_ATLANTIC', 'SEA_SOUTH_ATLANTIC_W', 'SEA_SOUTH_ATLANTIC_E'],
  },
  {
    id: 'SEA_SOUTH_ATLANTIC_W',
    name: 'South-West Atlantic',
    lon: -38,
    lat: -28,
    neighbors: ['SEA_CENTRAL_ATLANTIC', 'SEA_GULF_GUINEA', 'SEA_SOUTH_ATLANTIC_E', 'SEA_SOUTH_PACIFIC_E'],
  },
  {
    id: 'SEA_SOUTH_ATLANTIC_E',
    name: 'Cape & South-East Atlantic',
    lon: 6,
    lat: -33,
    neighbors: ['SEA_GULF_GUINEA', 'SEA_SOUTH_ATLANTIC_W', 'SEA_MOZAMBIQUE', 'SEA_INDIAN_SOUTH'],
  },

  // Red Sea, Gulf & Indian Ocean
  {
    id: 'SEA_RED_SEA',
    name: 'Red Sea & Gulf of Aden',
    lon: 41,
    lat: 18,
    neighbors: ['SEA_EAST_MED', 'SEA_ARABIAN_SEA'],
  },
  {
    id: 'SEA_PERSIAN_GULF',
    name: 'Persian Gulf',
    lon: 51.5,
    lat: 26.2,
    neighbors: ['SEA_ARABIAN_SEA'],
  },
  {
    id: 'SEA_ARABIAN_SEA',
    name: 'Arabian Sea',
    lon: 63,
    lat: 13,
    neighbors: ['SEA_RED_SEA', 'SEA_PERSIAN_GULF', 'SEA_BAY_BENGAL', 'SEA_MOZAMBIQUE', 'SEA_INDIAN_CENTRAL'],
  },
  {
    id: 'SEA_BAY_BENGAL',
    name: 'Bay of Bengal',
    lon: 89,
    lat: 13,
    neighbors: ['SEA_ARABIAN_SEA', 'SEA_INDIAN_CENTRAL', 'SEA_SOUTH_CHINA', 'SEA_JAVA_INDIES'],
  },
  {
    id: 'SEA_MOZAMBIQUE',
    name: 'Mozambique Channel',
    lon: 44,
    lat: -18,
    neighbors: ['SEA_SOUTH_ATLANTIC_E', 'SEA_ARABIAN_SEA', 'SEA_INDIAN_CENTRAL', 'SEA_INDIAN_SOUTH'],
  },
  {
    id: 'SEA_INDIAN_CENTRAL',
    name: 'Central Indian Ocean',
    lon: 78,
    lat: -14,
    neighbors: ['SEA_ARABIAN_SEA', 'SEA_BAY_BENGAL', 'SEA_MOZAMBIQUE', 'SEA_INDIAN_SOUTH', 'SEA_JAVA_INDIES'],
  },
  {
    id: 'SEA_INDIAN_SOUTH',
    name: 'Southern Indian Ocean',
    lon: 78,
    lat: -42,
    neighbors: ['SEA_SOUTH_ATLANTIC_E', 'SEA_MOZAMBIQUE', 'SEA_INDIAN_CENTRAL', 'SEA_CORAL_TASMAN', 'SEA_SOUTH_PACIFIC_W'],
  },

  // East & Southeast Asian Seas
  {
    id: 'SEA_SOUTH_CHINA',
    name: 'South China Sea',
    lon: 113,
    lat: 12,
    neighbors: ['SEA_BAY_BENGAL', 'SEA_JAVA_INDIES', 'SEA_EAST_CHINA', 'SEA_PHILIPPINE'],
  },
  {
    id: 'SEA_JAVA_INDIES',
    name: 'Java & Banda Sea',
    lon: 121,
    lat: -7,
    neighbors: ['SEA_BAY_BENGAL', 'SEA_INDIAN_CENTRAL', 'SEA_SOUTH_CHINA', 'SEA_PHILIPPINE', 'SEA_CORAL_TASMAN'],
  },
  {
    id: 'SEA_EAST_CHINA',
    name: 'East China & Yellow Sea',
    lon: 126,
    lat: 31,
    neighbors: ['SEA_SOUTH_CHINA', 'SEA_JAPAN', 'SEA_PHILIPPINE', 'SEA_NW_PACIFIC'],
  },
  {
    id: 'SEA_JAPAN',
    name: 'Sea of Japan & Okhotsk',
    lon: 141,
    lat: 45,
    neighbors: ['SEA_EAST_CHINA', 'SEA_NW_PACIFIC'],
  },
  {
    id: 'SEA_PHILIPPINE',
    name: 'Philippine Sea',
    lon: 138,
    lat: 18,
    neighbors: ['SEA_SOUTH_CHINA', 'SEA_JAVA_INDIES', 'SEA_EAST_CHINA', 'SEA_NW_PACIFIC', 'SEA_CENTRAL_PACIFIC', 'SEA_CORAL_TASMAN'],
  },
  {
    id: 'SEA_CORAL_TASMAN',
    name: 'Coral & Tasman Sea',
    lon: 158,
    lat: -28,
    neighbors: ['SEA_INDIAN_SOUTH', 'SEA_JAVA_INDIES', 'SEA_PHILIPPINE', 'SEA_CENTRAL_PACIFIC', 'SEA_SOUTH_PACIFIC_W'],
  },

  // Pacific Ocean
  {
    id: 'SEA_NW_PACIFIC',
    name: 'North-West Pacific',
    lon: 162,
    lat: 44,
    neighbors: ['SEA_ARCTIC_EAST', 'SEA_JAPAN', 'SEA_EAST_CHINA', 'SEA_PHILIPPINE', 'SEA_CENTRAL_PACIFIC', 'SEA_NE_PACIFIC'],
  },
  {
    id: 'SEA_CENTRAL_PACIFIC',
    name: 'Central Pacific',
    lon: -162,
    lat: 14,
    neighbors: ['SEA_PHILIPPINE', 'SEA_CORAL_TASMAN', 'SEA_NW_PACIFIC', 'SEA_NE_PACIFIC', 'SEA_EAST_PACIFIC', 'SEA_SOUTH_PACIFIC_W'],
  },
  {
    id: 'SEA_NE_PACIFIC',
    name: 'North-East Pacific',
    lon: -138,
    lat: 45,
    neighbors: ['SEA_ARCTIC_WEST', 'SEA_NW_PACIFIC', 'SEA_CENTRAL_PACIFIC', 'SEA_EAST_PACIFIC'],
  },
  {
    id: 'SEA_EAST_PACIFIC',
    name: 'Eastern Pacific',
    lon: -102,
    lat: 5,
    neighbors: ['SEA_CARIBBEAN', 'SEA_NE_PACIFIC', 'SEA_CENTRAL_PACIFIC', 'SEA_SOUTH_PACIFIC_E'],
  },
  {
    id: 'SEA_SOUTH_PACIFIC_W',
    name: 'South-West Pacific',
    lon: -162,
    lat: -32,
    neighbors: ['SEA_INDIAN_SOUTH', 'SEA_CORAL_TASMAN', 'SEA_CENTRAL_PACIFIC', 'SEA_SOUTH_PACIFIC_E'],
  },
  {
    id: 'SEA_SOUTH_PACIFIC_E',
    name: 'South-East Pacific',
    lon: -94,
    lat: -34,
    neighbors: ['SEA_EAST_PACIFIC', 'SEA_SOUTH_PACIFIC_W', 'SEA_SOUTH_ATLANTIC_W'],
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
