import { geoPath, geoProjection } from 'd3-geo';
import { feature, mesh, neighbors } from 'topojson-client';
import type { Topology, GeometryCollection, GeometryObject } from 'topojson-specification';
import worldProvincesRaw from './worldProvinces.json';
import type { TerrainType, TerritoryStatic } from '../types/game';

interface ProvinceProps {
  id: string;
  name: string;
  countryIso2: string;
  countryName: string;
  continent: string;
  terrain: TerrainType;
  regionFlagId?: string;
  baseEconomy: number;
  baseManpower: number;
  lat: number;
  lon: number;
}

export const MAP_WIDTH = 1600;
export const MAP_HEIGHT = 880;

// Strategic maritime crossings defined by [lonA, latA] <-> [lonB, latB]
// Automatically snaps to nearest coastal province so IDs are 100% resilient
const SEA_LANE_ANCHORS: [[number, number], [number, number]][] = [
  // North Atlantic & British Isles
  [[1.1, 51.1], [1.8, 50.9]], // Dover <-> Calais
  [[-3.5, 50.4], [-3.8, 48.5]], // Cornwall/Devon <-> Brittany
  [[-4.9, 51.8], [-6.5, 52.3]], // Wales <-> Ireland
  [[-6.0, 54.6], [-5.0, 55.1]], // Northern Ireland <-> Scotland
  [[-3.0, 57.6], [5.4, 60.3]], // Scotland <-> Western Norway
  [[-4.5, 58.5], [-19.0, 64.5]], // Scotland <-> Iceland
  [[-22.0, 65.0], [-42.0, 65.5]], // Iceland <-> East Greenland
  [[-51.0, 64.0], [-56.0, 53.0]], // West Greenland <-> Labrador
  [[-54.0, 47.5], [-60.5, 46.2]], // Newfoundland <-> Nova Scotia
  [[-70.5, 42.0], [-4.0, 50.5]], // New England <-> Britain
  // Baltic & Scandinavia
  [[12.4, 55.7], [13.2, 55.6]], // Denmark <-> Skåne
  [[10.6, 57.6], [10.4, 59.2]], // Jutland <-> Oslo
  [[18.2, 59.4], [22.5, 60.5]], // Stockholm <-> Southern Finland
  [[24.8, 60.1], [24.8, 59.4]], // Helsinki <-> Estonia
  [[16.0, 56.2], [17.0, 54.4]], // Southern Sweden <-> Pomerania
  // Mediterranean & Black Sea
  [[-5.5, 36.1], [-5.3, 35.7]], // Andalusia <-> Rif (Gibraltar)
  [[3.0, 43.3], [3.0, 36.7]], // Occitania <-> Algiers
  [[7.0, 43.5], [9.0, 42.2]], // Provence <-> Corsica
  [[9.3, 42.5], [10.4, 43.5]], // Corsica <-> Tuscany
  [[9.2, 41.3], [9.2, 41.1]], // Corsica <-> Sardinia
  [[9.2, 39.2], [10.1, 36.9]], // Sardinia <-> Tunisia
  [[15.7, 38.1], [15.3, 37.9]], // Calabria <-> Sicily
  [[12.8, 37.7], [10.8, 36.7]], // Sicily <-> Tunisia
  [[14.5, 36.9], [13.2, 32.8]], // Sicily <-> Tripoli
  [[18.2, 40.2], [20.1, 39.7]], // Apulia <-> Epirus/Albania
  [[23.8, 37.9], [27.1, 38.4]], // Attica <-> Izmir
  [[24.5, 35.3], [32.5, 35.1]], // Crete/Aegean <-> Cyprus
  [[33.3, 35.2], [35.3, 36.8]], // Cyprus <-> Cilicia
  [[33.4, 34.8], [31.2, 31.2]], // Cyprus <-> Nile Delta
  [[34.0, 44.6], [35.0, 41.5]], // Crimea <-> Sinop/Black Sea
  // Red Sea, Gulf & Indian Ocean
  [[34.0, 27.5], [36.5, 27.0]], // Sinai/Egypt <-> Hejaz
  [[43.4, 13.0], [43.0, 11.7]], // Yemen <-> Djibouti
  [[45.0, 12.8], [45.0, 10.4]], // Aden <-> Somaliland
  [[51.5, 25.3], [52.5, 27.5]], // Persian Gulf crossing
  [[79.3, 9.2], [80.0, 9.5]], // Tamil Nadu <-> Sri Lanka
  [[40.5, -15.0], [45.0, -16.0]], // Mozambique <-> Madagascar
  [[49.2, -12.3], [39.3, -7.0]], // Madagascar <-> Tanzania
  // East Asia & Oceania
  [[141.5, 41.5], [141.0, 41.0]], // Hokkaido <-> Tohoku
  [[142.0, 45.2], [142.5, 47.0]], // Hokkaido <-> Sakhalin/Primorye
  [[130.5, 33.6], [129.0, 35.1]], // Kyushu <-> Busan/Korea
  [[130.0, 32.8], [121.5, 31.2]], // Kyushu <-> Shanghai/Jiangsu
  [[119.5, 25.5], [121.0, 24.5]], // Fujian <-> Taiwan
  [[120.8, 22.0], [121.0, 18.2]], // Taiwan <-> Luzon
  [[122.0, 7.0], [118.0, 5.5]], // Mindanao <-> Borneo (Sabah)
  [[125.0, 5.8], [124.8, 1.4]], // Mindanao <-> Sulawesi
  [[103.5, 1.4], [103.0, 0.5]], // Malaya <-> Sumatra
  [[105.8, -5.9], [106.0, -6.1]], // Sumatra <-> Java
  [[112.7, -7.2], [114.5, -3.3]], // Java <-> Kalimantan
  [[117.0, -3.5], [119.5, -4.5]], // Kalimantan <-> Sulawesi
  [[120.5, -3.5], [134.0, -3.0]], // Sulawesi <-> West Papua
  [[114.0, -8.5], [130.8, -12.4]], // Java/Lesser Sunda <-> Northern Territory
  [[142.5, -10.8], [143.0, -9.2]], // Queensland <-> Papua New Guinea
  [[146.5, -39.0], [146.8, -41.2]], // Victoria <-> Tasmania
  [[151.2, -33.8], [174.5, -36.8]], // NSW <-> North Island NZ
  [[174.8, -41.2], [173.9, -41.5]], // Cook Strait NZ
  [[150.5, -10.2], [156.5, -7.5]], // PNG <-> Solomon Islands
  [[160.2, -9.5], [167.0, -15.5]], // Solomons <-> Vanuatu
  [[168.3, -17.7], [177.5, -18.0]], // Vanuatu <-> Fiji
  [[166.5, -22.2], [153.0, -27.4]], // New Caledonia <-> Queensland
  // Americas & Pacific
  [[-80.2, 25.5], [-77.3, 25.0]], // Florida <-> Bahamas
  [[-80.5, 25.0], [-81.0, 23.0]], // Florida <-> Cuba
  [[-84.5, 21.8], [-87.0, 21.0]], // Cuba <-> Yucatán
  [[-77.5, 20.0], [-77.5, 18.2]], // Cuba <-> Jamaica
  [[-74.5, 20.0], [-73.3, 19.8]], // Cuba <-> Haiti
  [[-68.5, 18.5], [-67.1, 18.3]], // Dominican Rep <-> Puerto Rico
  [[-65.8, 18.2], [-61.4, 10.6]], // Puerto Rico <-> Trinidad
  [[-61.5, 10.5], [-62.0, 10.3]], // Trinidad <-> Venezuela
  [[-122.0, 36.5], [-156.0, 20.8]], // California <-> Hawaii
  [[-158.0, 21.5], [140.0, 35.5]], // Hawaii <-> Tokyo
  [[-166.0, 65.5], [-172.0, 64.5]], // Alaska <-> Chukotka (wrap handled)
  [[-67.0, -52.0], [-59.5, -51.7]], // Patagonia <-> Falklands
  [[-35.0, -8.0], [-17.4, 14.7]], // Brazil <-> Senegal
  [[-9.2, 38.7], [-35.0, -8.0]], // Portugal <-> Brazil
];

export interface WorldMapData {
  territories: TerritoryStatic[];
  byId: Record<string, TerritoryStatic>;
  byCountryIso2: Record<string, TerritoryStatic[]>;
  seaLaneSegments: { idA: string; idB: string; x1: number; y1: number; x2: number; y2: number }[];
  buildNationBorderPath: (ownerById: Record<string, string | null>) => string;
}

function findNearestProvinceByLonLat(territories: TerritoryStatic[], lon: number, lat: number): TerritoryStatic | null {
  let best: TerritoryStatic | null = null;
  let bestD = Infinity;
  const cosLat = Math.cos((lat * Math.PI) / 180);
  for (const t of territories) {
    const dx = (t.lon - lon) * cosLat;
    const dy = t.lat - lat;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function buildWorldMap(): WorldMapData {
  const topology = worldProvincesRaw as unknown as Topology<{
    provinces: GeometryCollection<ProvinceProps>;
  }>;

  const geoms = topology.objects.provinces.geometries;
  const geoFeatures = feature(topology, topology.objects.provinces);

  // Miller Cylindrical Projection matching Age of Civilizations II map style
  const projection = geoProjection((lambda, phi) => [
    lambda,
    1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi)),
  ]).fitExtent(
    [
      [14, 14],
      [MAP_WIDTH - 14, MAP_HEIGHT - 14],
    ],
    geoFeatures
  );

  const pathGen = geoPath(projection);
  const neighborIdxList = neighbors(geoms);
  const territories: TerritoryStatic[] = [];
  const byId: Record<string, TerritoryStatic> = {};
  const byCountryIso2: Record<string, TerritoryStatic[]> = {};

  const hasPath2D = typeof Path2D !== 'undefined';

  for (let i = 0; i < geoFeatures.features.length; i++) {
    const f = geoFeatures.features[i];
    const props = (f.properties ?? geoms[i].properties) as ProvinceProps;
    const id = props.id;
    const pathD = pathGen(f) ?? '';
    const area = Math.max(0.5, pathGen.area(f));
    let centroid = pathGen.centroid(f) as [number, number];
    if (!Number.isFinite(centroid[0]) || !Number.isFinite(centroid[1])) {
      const pFallback = projection([props.lon ?? 0, props.lat ?? 0]);
      centroid = pFallback ? [pFallback[0], pFallback[1]] : [MAP_WIDTH / 2, MAP_HEIGHT / 2];
    }

    const landNeighborIds = (neighborIdxList[i] ?? [])
      .map((nIdx) => (geoms[nIdx]?.properties as ProvinceProps | undefined)?.id)
      .filter((nid): nid is string => Boolean(nid) && nid !== id);

    const t: TerritoryStatic = {
      id,
      iso2: props.countryIso2,
      countryIso2: props.countryIso2,
      countryName: props.countryName,
      regionFlagId: props.regionFlagId,
      terrain: props.terrain ?? 'plains',
      name: props.name,
      continent: props.continent ?? 'World',
      pathD,
      centroid,
      area,
      landNeighbors: Array.from(new Set(landNeighborIds)),
      seaNeighbors: [],
      baseEconomy: props.baseEconomy ?? 4,
      baseManpower: props.baseManpower ?? 3,
      lat: props.lat ?? 0,
      lon: props.lon ?? 0,
      path2d: hasPath2D && pathD ? new Path2D(pathD) : undefined,
    };

    territories.push(t);
    byId[id] = t;
    if (!byCountryIso2[t.countryIso2]) byCountryIso2[t.countryIso2] = [];
    byCountryIso2[t.countryIso2].push(t);
  }

  const seaLaneSegments: WorldMapData['seaLaneSegments'] = [];
  const seenPair = new Set<string>();

  const addSeaLane = (tA: TerritoryStatic, tB: TerritoryStatic) => {
    if (!tA || !tB || tA.id === tB.id) return;
    if (tA.landNeighbors.includes(tB.id)) return;
    if (!tA.seaNeighbors.includes(tB.id)) tA.seaNeighbors.push(tB.id);
    if (!tB.seaNeighbors.includes(tA.id)) tB.seaNeighbors.push(tA.id);

    const key = tA.id < tB.id ? `${tA.id}-${tB.id}` : `${tB.id}-${tA.id}`;
    if (!seenPair.has(key)) {
      seenPair.add(key);
      const dx = Math.abs(tA.centroid[0] - tB.centroid[0]);
      if (dx < MAP_WIDTH * 0.65) {
        seaLaneSegments.push({
          idA: tA.id,
          idB: tB.id,
          x1: tA.centroid[0],
          y1: tA.centroid[1],
          x2: tB.centroid[0],
          y2: tB.centroid[1],
        });
      }
    }
  };

  for (const [[lonA, latA], [lonB, latB]] of SEA_LANE_ANCHORS) {
    const tA = findNearestProvinceByLonLat(territories, lonA, latA);
    const tB = findNearestProvinceByLonLat(territories, lonB, latB);
    if (tA && tB) addSeaLane(tA, tB);
  }

  // Automatic safety net: connect any remaining island/archipelago province with 0 neighbors to nearest province
  for (const t of territories) {
    if (t.landNeighbors.length === 0 && t.seaNeighbors.length === 0) {
      let nearest: TerritoryStatic | null = null;
      let bestDist = Infinity;
      for (const other of territories) {
        if (other.id === t.id) continue;
        const d = Math.hypot(other.centroid[0] - t.centroid[0], other.centroid[1] - t.centroid[1]);
        if (d < bestDist) {
          bestDist = d;
          nearest = other;
        }
      }
      if (nearest) addSeaLane(t, nearest);
    }
  }

  const buildNationBorderPath = (ownerById: Record<string, string | null>): string => {
    const borderMesh = mesh(
      topology,
      topology.objects.provinces,
      (a: GeometryObject, b: GeometryObject) => {
        if (a === b) return true;
        const idA = (a.properties as ProvinceProps | undefined)?.id;
        const idB = (b.properties as ProvinceProps | undefined)?.id;
        if (!idA || !idB) return false;
        return (ownerById[idA] ?? null) !== (ownerById[idB] ?? null);
      }
    );
    return pathGen(borderMesh) ?? '';
  };

  return { territories, byId, byCountryIso2, seaLaneSegments, buildNationBorderPath };
}

export const WORLD_MAP: WorldMapData = buildWorldMap();

export function getAllNeighbors(territoryId: string): string[] {
  const t = WORLD_MAP.byId[territoryId];
  if (!t) return [];
  return Array.from(new Set([...t.landNeighbors, ...t.seaNeighbors]));
}

export function isSeaCrossing(fromId: string, toId: string): boolean {
  const t = WORLD_MAP.byId[fromId];
  if (!t) return false;
  return !t.landNeighbors.includes(toId) && t.seaNeighbors.includes(toId);
}
