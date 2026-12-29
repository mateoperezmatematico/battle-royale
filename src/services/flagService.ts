import type { CustomFlagConfig, CustomFlagEmblem, CustomFlagLayout, FlagSpec } from '../types/game';
import { CURATED_FLAGS, CURATED_FLAG_MAP } from '../data/curatedFlags';

export interface FlagIndexEntry {
  id: string;
  name: string;
  type?: string[];
  region?: string[];
  colors?: string[];
  features?: string[];
  t?: (number | null)[][];
  rev?: string;
}

export interface FlagCatalogResult {
  flags: FlagIndexEntry[];
  facets: {
    types: string[];
    regions: string[];
    colors: string[];
    features: string[];
  };
  fromLive: boolean;
}

let cachedCatalog: FlagCatalogResult | null = null;
let inflightPromise: Promise<FlagCatalogResult> | null = null;

function buildFacets(flags: FlagIndexEntry[]) {
  const typeCounts = new Map<string, number>();
  const regionCounts = new Map<string, number>();
  const colorCounts = new Map<string, number>();
  const featureCounts = new Map<string, number>();

  for (const f of flags) {
    for (const t of f.type ?? []) typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
    for (const r of f.region ?? []) regionCounts.set(r, (regionCounts.get(r) ?? 0) + 1);
    for (const c of f.colors ?? []) colorCounts.set(c, (colorCounts.get(c) ?? 0) + 1);
    for (const feat of f.features ?? []) featureCounts.set(feat, (featureCounts.get(feat) ?? 0) + 1);
  }

  const sortDesc = (m: Map<string, number>) =>
    Array.from(m.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([k]) => k);

  return {
    types: sortDesc(typeCounts),
    regions: sortDesc(regionCounts),
    colors: sortDesc(colorCounts),
    features: sortDesc(featureCounts),
  };
}

export function getCuratedCatalog(): FlagCatalogResult {
  return {
    flags: CURATED_FLAGS,
    facets: buildFacets(CURATED_FLAGS),
    fromLive: false,
  };
}

export async function loadFullFlagCatalog(): Promise<FlagCatalogResult> {
  if (cachedCatalog) return cachedCatalog;
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    try {
      const res = await fetch('https://flags.niemela.se/data/flags.json', {
        mode: 'cors',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rawFlags: FlagIndexEntry[] = Array.isArray(json?.flags) ? json.flags : [];
      if (rawFlags.length === 0) throw new Error('Empty catalog');

      const facets = {
        types: Array.isArray(json?.facets?.types)
          ? json.facets.types.map((x: [string, number]) => x[0])
          : buildFacets(rawFlags).types,
        regions: Array.isArray(json?.facets?.regions)
          ? json.facets.regions.map((x: [string, number]) => x[0])
          : buildFacets(rawFlags).regions,
        colors: Array.isArray(json?.facets?.colors)
          ? json.facets.colors.map((x: [string, number]) => x[0])
          : buildFacets(rawFlags).colors,
        features: Array.isArray(json?.facets?.features)
          ? json.facets.features.map((x: [string, number]) => x[0])
          : buildFacets(rawFlags).features,
      };

      cachedCatalog = { flags: rawFlags, facets, fromLive: true };
      return cachedCatalog;
    } catch {
      const fallback = getCuratedCatalog();
      cachedCatalog = fallback;
      return fallback;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

export function getNiemelaFlagUrls(id: string, rev?: string): [string, string] {
  const knownRev = rev ?? CURATED_FLAG_MAP[id]?.rev;
  const query = knownRev ? `?v=${knownRev}` : '';
  return [
    `https://flags.niemela.se/data/${encodeURIComponent(id)}.svg${query}`,
    `https://raw.githubusercontent.com/niemela/flags/master/data/${encodeURIComponent(id)}.svg`,
  ];
}

export interface FlagFilterOptions {
  query?: string;
  type?: string;
  region?: string;
  color?: string;
  feature?: string;
}

export function filterFlags(entries: FlagIndexEntry[], opts: FlagFilterOptions): FlagIndexEntry[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const type = opts.type && opts.type !== 'all' ? opts.type : '';
  const region = opts.region && opts.region !== 'all' ? opts.region : '';
  const color = opts.color && opts.color !== 'all' ? opts.color : '';
  const feature = opts.feature && opts.feature !== 'all' ? opts.feature : '';

  return entries.filter((f) => {
    if (type && !(f.type ?? []).includes(type)) return false;
    if (region && !(f.region ?? []).includes(region)) return false;
    if (color && !(f.colors ?? []).includes(color)) return false;
    if (feature && !(f.features ?? []).includes(feature)) return false;
    if (q) {
      const hay = `${f.name ?? ''} ${f.id}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const CUSTOM_LAYOUT_OPTIONS: { id: CustomFlagLayout; label: string }[] = [
  { id: 'horizontal-tricolor', label: 'Horizontal Tricolor' },
  { id: 'vertical-tricolor', label: 'Vertical Tricolor' },
  { id: 'horizontal-bicolor', label: 'Horizontal Bicolor' },
  { id: 'vertical-bicolor', label: 'Vertical Bicolor' },
  { id: 'nordic-cross', label: 'Nordic Cross' },
  { id: 'centered-cross', label: 'Centered Cross' },
  { id: 'saltire', label: 'Saltire' },
  { id: 'diagonal', label: 'Diagonal Bend' },
  { id: 'quartered', label: 'Quartered Arms' },
  { id: 'canton', label: 'Canton & Field' },
  { id: 'chevron', label: 'Hoist Chevron' },
  { id: 'rising-sun', label: 'Imperial Sunburst' },
  { id: 'bordered', label: 'Bordered Field' },
  { id: 'solid', label: 'Solid Banner' },
];

export const CUSTOM_EMBLEM_OPTIONS: { id: CustomFlagEmblem; label: string }[] = [
  { id: 'none', label: 'No Emblem' },
  { id: 'text', label: 'Custom Text' },
  { id: 'eagle', label: 'Imperial Eagle' },
  { id: 'crown', label: 'Royal Crown' },
  { id: 'star', label: 'Sovereign Star' },
  { id: 'stars-arc', label: 'Constellation Arc' },
  { id: 'crescent', label: 'Crescent & Star' },
  { id: 'sun', label: 'Radiant Sun' },
  { id: 'shield', label: 'Heraldic Shield' },
  { id: 'swords', label: 'Crossed Sabers' },
  { id: 'laurel', label: 'Senate Laurel' },
  { id: 'fleur', label: 'Fleur-de-Lis' },
  { id: 'anchor', label: 'Naval Anchor' },
  { id: 'compass', label: 'Compass Rose' },
  { id: 'gear-hammer', label: 'Industrial Cog' },
];

export const DEFAULT_CUSTOM_FLAG: CustomFlagConfig = {
  layout: 'horizontal-tricolor',
  primaryColor: '#1e3a8a',
  secondaryColor: '#f8fafc',
  tertiaryColor: '#b91c1c',
  emblem: 'eagle',
  emblemColor: '#d4af37',
  emblemScale: 1,
};

function escapeXmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderEmblemSvg(
  emblem: CustomFlagEmblem,
  color: string,
  cx: number,
  cy: number,
  scale: number,
  emblemText?: string
): string {
  if (emblem === 'none') return '';
  const t = `translate(${cx},${cy}) scale(${scale})`;

  switch (emblem) {
    case 'text': {
      const txt = (emblemText ?? '★').trim().slice(0, 8) || '★';
      const escaped = escapeXmlText(txt);
      const len = Array.from(txt).length;
      const fontSize = len <= 1 ? 108 : len === 2 ? 76 : len === 3 ? 56 : 40;
      return `<g transform="${t}"><text x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="${color}" font-family="'Noto Serif SC', 'Songti SC', 'SimSun', Georgia, serif" font-weight="900" font-size="${fontSize}">${escaped}</text></g>`;
    }
    case 'star':
      return `<g transform="${t}" fill="${color}"><polygon points="0,-32 8.5,-10 31,-10 13,4 19,27 0,14 -19,27 -13,4 -31,-10 -8.5,-10"/></g>`;
    case 'stars-arc': {
      const pts = [-38, -19, 0, 19, 38].map((ang) => {
        const rad = ((ang - 90) * Math.PI) / 180;
        const x = Math.cos(rad) * 34;
        const y = Math.sin(rad) * 34 + 10;
        return `<polygon transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(0.32)" points="0,-28 7,-9 27,-9 11,3 17,23 0,11 -17,23 -11,3 -27,-9 -7,-9"/>`;
      });
      return `<g transform="${t}" fill="${color}">${pts.join('')}</g>`;
    }
    case 'crown':
      return `<g transform="${t}" fill="${color}">
        <path d="M-30,18 L-34,-12 L-16,4 L0,-20 L16,4 L34,-12 L30,18 Z"/>
        <rect x="-31" y="21" width="62" height="7" rx="2"/>
        <circle cx="-34" cy="-15" r="3.5"/><circle cx="0" cy="-24" r="4"/><circle cx="34" cy="-15" r="3.5"/>
      </g>`;
    case 'crescent':
      return `<g transform="${t}" fill="${color}">
        <path d="M4,-28 A28,28 0 1,0 4,28 A22,22 0 1,1 4,-28 Z"/>
        <polygon transform="translate(17,0) scale(0.45)" points="0,-28 7,-9 27,-9 11,3 17,23 0,11 -17,23 -11,3 -27,-9 -7,-9"/>
      </g>`;
    case 'sun': {
      const rays = Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        const x1 = Math.cos(a) * 20;
        const y1 = Math.sin(a) * 20;
        const x2 = Math.cos(a) * 36;
        const y2 = Math.sin(a) * 36;
        const p1 = `${(Math.cos(a - 0.14) * 20).toFixed(1)},${(Math.sin(a - 0.14) * 20).toFixed(1)}`;
        const p2 = `${(Math.cos(a + 0.14) * 20).toFixed(1)},${(Math.sin(a + 0.14) * 20).toFixed(1)}`;
        void x1;
        void y1;
        return `<polygon points="${p1} ${x2.toFixed(1)},${y2.toFixed(1)} ${p2}"/>`;
      }).join('');
      return `<g transform="${t}" fill="${color}">${rays}<circle cx="0" cy="0" r="17"/></g>`;
    }
    case 'eagle':
      return `<g transform="${t}" fill="${color}">
        <path d="M0,-30 L6,-22 L3,-16 L12,-14 L38,-22 L32,-10 L36,-4 L26,2 L30,8 L14,8 L10,18 L18,28 L6,25 L0,33 L-6,25 L-18,28 L-10,18 L-14,8 L-30,8 L-26,2 L-36,-4 L-32,-10 L-38,-22 L-12,-14 L-3,-16 L-6,-22 Z"/>
        <circle cx="-2" cy="-24" r="2.2" fill="#09111e"/>
      </g>`;
    case 'shield':
      return `<g transform="${t}">
        <path d="M-24,-28 L24,-28 L24,0 C24,18 0,32 0,32 C0,32 -24,18 -24,0 Z" fill="${color}"/>
        <path d="M-17,-21 L17,-21 L17,-1 C17,12 0,23 0,23 C0,23 -17,12 -17,-1 Z" fill="none" stroke="#09111e" stroke-opacity="0.35" stroke-width="3"/>
      </g>`;
    case 'swords':
      return `<g transform="${t}" fill="${color}">
        <g transform="rotate(42)"><rect x="-2.5" y="-34" width="5" height="50" rx="2"/><rect x="-11" y="10" width="22" height="4.5" rx="1.5"/><rect x="-3" y="14" width="6" height="12" rx="1"/></g>
        <g transform="rotate(-42)"><rect x="-2.5" y="-34" width="5" height="50" rx="2"/><rect x="-11" y="10" width="22" height="4.5" rx="1.5"/><rect x="-3" y="14" width="6" height="12" rx="1"/></g>
      </g>`;
    case 'laurel':
      return `<g transform="${t}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round">
        <path d="M-8,26 C-28,18 -34,-8 -16,-28"/>
        <path d="M8,26 C28,18 34,-8 16,-28"/>
        <g fill="${color}" stroke="none">
          <ellipse cx="-25" cy="8" rx="6" ry="3" transform="rotate(-35 -25 8)"/>
          <ellipse cx="-27" cy="-5" rx="6" ry="3" transform="rotate(-15 -27 -5)"/>
          <ellipse cx="-22" cy="-18" rx="6" ry="3" transform="rotate(15 -22 -18)"/>
          <ellipse cx="25" cy="8" rx="6" ry="3" transform="rotate(35 25 8)"/>
          <ellipse cx="27" cy="-5" rx="6" ry="3" transform="rotate(15 27 -5)"/>
          <ellipse cx="22" cy="-18" rx="6" ry="3" transform="rotate(-15 22 -18)"/>
          <polygon transform="translate(0,-6) scale(0.42)" points="0,-28 7,-9 27,-9 11,3 17,23 0,11 -17,23 -11,3 -27,-9 -7,-9"/>
        </g>
      </g>`;
    case 'fleur':
      return `<g transform="${t}" fill="${color}">
        <path d="M0,-34 C8,-20 8,-6 4,4 L12,4 C16,-14 30,-18 28,-2 C26,10 14,12 6,10 L6,15 L15,15 L15,21 L5,21 L7,31 L-7,31 L-5,21 L-15,21 L-15,15 L-6,15 L-6,10 C-14,12 -26,10 -28,-2 C-30,-18 -16,-14 -12,4 L-4,4 C-8,-6 -8,-20 0,-34 Z"/>
      </g>`;
    case 'anchor':
      return `<g transform="${t}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="0" cy="-24" r="6"/>
        <line x1="0" y1="-18" x2="0" y2="26"/>
        <line x1="-14" y1="-8" x2="14" y2="-8"/>
        <path d="M-24,10 C-22,26 22,26 24,10"/>
        <polygon points="-29,12 -24,2 -17,12" fill="${color}" stroke="none"/>
        <polygon points="29,12 24,2 17,12" fill="${color}" stroke="none"/>
      </g>`;
    case 'compass':
      return `<g transform="${t}" fill="${color}">
        <polygon points="0,-34 7,-7 34,0 7,7 0,34 -7,7 -34,0 -7,-7"/>
        <circle cx="0" cy="0" r="6" fill="#09111e"/>
      </g>`;
    case 'gear-hammer': {
      const teeth = Array.from({ length: 8 }, (_, i) => {
        const deg = i * 45;
        return `<rect x="-4" y="-30" width="8" height="10" rx="1.5" transform="rotate(${deg})"/>`;
      }).join('');
      return `<g transform="${t}" fill="${color}">
        ${teeth}
        <circle cx="0" cy="0" r="22"/>
        <circle cx="0" cy="0" r="13" fill="#09111e"/>
        <rect x="-4" y="-12" width="8" height="24" rx="1"/>
        <rect x="-12" y="-4" width="24" height="8" rx="1"/>
      </g>`;
    }
  }
}

export function renderCustomFlagSvg(config: CustomFlagConfig): string {
  const { layout, primaryColor: c1, secondaryColor: c2, tertiaryColor: c3, emblem, emblemColor } = config;
  const scale = config.emblemScale ?? 1;
  const W = 300;
  const H = 200;
  let body = '';
  let emblemCx = W / 2;
  let emblemCy = H / 2;
  let emblemScale = scale;

  switch (layout) {
    case 'solid':
      body = `<rect width="${W}" height="${H}" fill="${c1}"/>`;
      break;
    case 'bordered':
      body = `<rect width="${W}" height="${H}" fill="${c2}"/><rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="${c1}"/>`;
      break;
    case 'horizontal-bicolor':
      body = `<rect width="${W}" height="${H / 2}" fill="${c1}"/><rect y="${H / 2}" width="${W}" height="${H / 2}" fill="${c2}"/>`;
      break;
    case 'vertical-bicolor':
      body = `<rect width="${W / 2}" height="${H}" fill="${c1}"/><rect x="${W / 2}" width="${W / 2}" height="${H}" fill="${c2}"/>`;
      break;
    case 'horizontal-tricolor':
      body = `<rect width="${W}" height="67" fill="${c1}"/><rect y="66.6" width="${W}" height="67" fill="${c2}"/><rect y="133.3" width="${W}" height="67" fill="${c3}"/>`;
      break;
    case 'vertical-tricolor':
      body = `<rect width="100" height="${H}" fill="${c1}"/><rect x="100" width="100" height="${H}" fill="${c2}"/><rect x="200" width="100" height="${H}" fill="${c3}"/>`;
      break;
    case 'nordic-cross':
      body = `<rect width="${W}" height="${H}" fill="${c1}"/>
        <rect x="76" width="44" height="${H}" fill="${c3}"/><rect y="78" width="${W}" height="44" fill="${c3}"/>
        <rect x="85" width="26" height="${H}" fill="${c2}"/><rect y="87" width="${W}" height="26" fill="${c2}"/>`;
      emblemCx = 98;
      emblemScale = scale * 0.68;
      break;
    case 'centered-cross':
      body = `<rect width="${W}" height="${H}" fill="${c1}"/>
        <rect x="128" width="44" height="${H}" fill="${c3}"/><rect y="78" width="${W}" height="44" fill="${c3}"/>
        <rect x="135" width="30" height="${H}" fill="${c2}"/><rect y="85" width="${W}" height="30" fill="${c2}"/>`;
      break;
    case 'saltire':
      body = `<rect width="${W}" height="${H}" fill="${c1}"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="${c3}" stroke-width="44"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="${c3}" stroke-width="44"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="${c2}" stroke-width="26"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="${c2}" stroke-width="26"/>`;
      break;
    case 'diagonal':
      body = `<polygon points="0,0 ${W},0 0,${H}" fill="${c1}"/><polygon points="${W},0 ${W},${H} 0,${H}" fill="${c3}"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="${c2}" stroke-width="42"/>`;
      break;
    case 'quartered':
      body = `<rect width="${W / 2}" height="${H / 2}" fill="${c1}"/>
        <rect x="${W / 2}" width="${W / 2}" height="${H / 2}" fill="${c2}"/>
        <rect y="${H / 2}" width="${W / 2}" height="${H / 2}" fill="${c2}"/>
        <rect x="${W / 2}" y="${H / 2}" width="${W / 2}" height="${H / 2}" fill="${c1}"/>`;
      break;
    case 'canton':
      body = `<rect width="${W}" height="${H}" fill="${c1}"/>
        <rect y="40" width="${W}" height="40" fill="${c2}"/><rect y="120" width="${W}" height="40" fill="${c2}"/>
        <rect width="136" height="110" fill="${c3}"/>`;
      emblemCx = 68;
      emblemCy = 55;
      emblemScale = scale * 0.85;
      break;
    case 'chevron':
      body = `<rect width="${W}" height="${H / 2}" fill="${c1}"/><rect y="${H / 2}" width="${W}" height="${H / 2}" fill="${c2}"/>
        <polygon points="0,0 138,${H / 2} 0,${H}" fill="${c3}"/>`;
      emblemCx = 54;
      emblemCy = H / 2;
      emblemScale = scale * 0.78;
      break;
    case 'rising-sun': {
      const rays = Array.from({ length: 16 }, (_, i) => {
        const a1 = (i * 22.5 * Math.PI) / 180;
        const a2 = ((i * 22.5 + 11.25) * Math.PI) / 180;
        const r = 240;
        return `<polygon points="150,100 ${(150 + Math.cos(a1) * r).toFixed(1)},${(100 + Math.sin(a1) * r).toFixed(1)} ${(150 + Math.cos(a2) * r).toFixed(1)},${(100 + Math.sin(a2) * r).toFixed(1)}" fill="${c2}"/>`;
      }).join('');
      body = `<rect width="${W}" height="${H}" fill="${c1}"/>${rays}<circle cx="150" cy="100" r="46" fill="${c3}"/>`;
      emblemScale = scale * 0.9;
      break;
    }
  }

  const emb = renderEmblemSvg(emblem, emblemColor, emblemCx, emblemCy, emblemScale, config.emblemText);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${body}${emb}</svg>`;
}

export function customFlagToDataUrl(config: CustomFlagConfig): string {
  const svg = renderCustomFlagSvg(config);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function flagSpecToLabel(flag: FlagSpec): string {
  if (flag.kind === 'niemela') {
    return flag.name ?? CURATED_FLAG_MAP[flag.id]?.name ?? flag.id;
  }
  if (flag.kind === 'custom') {
    return flag.name ?? `Custom (${flag.config.layout})`;
  }
  return flag.name ?? 'Custom Image Flag';
}
