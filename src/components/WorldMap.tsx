import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, Coins, Compass, Crosshair, Flame, Globe, Maximize2, Minus, Mountain, Plus, Shield, Swords, Truck } from 'lucide-react';
import type { AirMissionKind, FlagSpec, GameState, MapDisplaySettings, MapMode, PendingAirOrder, PendingNavalOrder } from '../types/game';
import { MAP_HEIGHT, MAP_WIDTH, WORLD_MAP, getAllNeighbors, getSeaZoneNeighbors, isSeaCrossing } from '../data/worldMap';
import { SHIP_TRANSPORT_CAPACITY } from '../engine/gameEngine';
import { TERRAIN_DEFS, getAirRange, hasMilitaryAccess, isInAirRange } from '../engine/selectors';
import { computeSupplyMap } from '../engine/supply';
import { customFlagToDataUrl, getNiemelaFlagUrls } from '../services/flagService';
import { FlagImage } from './FlagImage';
import { MapSettingsPopover } from './MapSettingsPopover';

const SEA_ZONE_HIT_OFFSET = 100000;

interface WorldMapProps {
  gameState: GameState;
  selectedTerritoryId: string | null;
  selectedSeaZoneId: string | null;
  targetingFromId: string | null;
  airTargeting: { fromId: string; kind: AirMissionKind; aircraft: number } | null;
  attackRatio: number;
  onChangeAttackRatio: (ratio: number) => void;
  focusTrigger: { territoryId: string; nonce: number } | null;
  mapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  displaySettings: MapDisplaySettings;
  onChangeDisplaySettings: (settings: MapDisplaySettings) => void;
  onSelectTerritory: (territoryId: string) => void;
  onSelectSeaZone: (seaZoneId: string | null) => void;
  onProvinceOrder: (fromId: string, toId: string, troops: number, actingNationId?: string) => void;
  onNavalOrder: (order: Omit<PendingNavalOrder, 'id'>) => void;
  onAirOrder: (order: Omit<PendingAirOrder, 'id'>) => void;
  onCancelTargeting: () => void;
  onCancelAirTargeting: () => void;
  editorPaintMode?: boolean;
}

// Cached HTMLImageElement loader for Capital Flags on Canvas
const flagImgCache = new Map<string, HTMLImageElement | 'failed'>();

function getFlagCacheKey(flag: FlagSpec): string {
  if (flag.kind === 'niemela') return `n:${flag.id}:${flag.rev ?? ''}`;
  if (flag.kind === 'custom') return `c:${JSON.stringify(flag.config)}`;
  return `u:${flag.url}`;
}

function getOrLoadFlagImage(flag: FlagSpec, onLoad: () => void): HTMLImageElement | null {
  const key = getFlagCacheKey(flag);
  const existing = flagImgCache.get(key);
  if (existing === 'failed') return null;
  if (existing) return existing.complete && existing.naturalWidth > 0 ? existing : null;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  flagImgCache.set(key, img);

  if (flag.kind === 'custom') {
    img.onload = onLoad;
    img.onerror = () => flagImgCache.set(key, 'failed');
    img.src = customFlagToDataUrl(flag.config);
  } else if (flag.kind === 'url') {
    img.onload = onLoad;
    img.onerror = () => flagImgCache.set(key, 'failed');
    img.src = flag.url;
  } else {
    const [primary, fallback] = getNiemelaFlagUrls(flag.id, flag.rev);
    let triedFallback = false;
    img.onload = onLoad;
    img.onerror = () => {
      if (!triedFallback) {
        triedFallback = true;
        img.src = fallback;
      } else {
        flagImgCache.set(key, 'failed');
      }
    };
    img.src = primary;
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  size: number,
  color: string
) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - size * Math.cos(ang - 0.45), y2 - size * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - size * Math.cos(ang + 0.45), y2 - size * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
}

export const WorldMap: React.FC<WorldMapProps> = ({
  gameState,
  selectedTerritoryId,
  selectedSeaZoneId,
  targetingFromId,
  airTargeting,
  attackRatio,
  onChangeAttackRatio,
  focusTrigger,
  mapMode,
  onChangeMapMode,
  displaySettings,
  onChangeDisplaySettings,
  onSelectTerritory,
  onSelectSeaZone,
  onProvinceOrder,
  onNavalOrder,
  onAirOrder,
  onCancelTargeting,
  onCancelAirTargeting,
  editorPaintMode = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const patternCacheRef = useRef<Map<string, CanvasPattern>>(new Map());

  const [size, setSize] = useState({ width: 1200, height: 700 });
  const [zoom, setZoom] = useState(1.04);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredSeaZoneId, setHoveredSeaZoneId] = useState<string | null>(null);
  const [flagLoadTick, setFlagLoadTick] = useState(0);
  const [dashPhase, setDashPhase] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
    moved: false,
  });

  const player = gameState.nations[gameState.playerNationId];

  // Track container size cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setSize({ width: Math.max(320, el.clientWidth), height: Math.max(240, el.clientHeight) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Build offscreen RGB hit-test buffer once (1600 x 880): Sea Zones underneath, Land Provinces on top
  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = MAP_WIDTH;
    off.height = MAP_HEIGHT;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < WORLD_MAP.seaZones.length; i++) {
      const sz = WORLD_MAP.seaZones[i];
      if (!sz.path2d) continue;
      const idx = SEA_ZONE_HIT_OFFSET + i;
      ctx.fillStyle = `rgb(${(idx >> 16) & 255},${(idx >> 8) & 255},${idx & 255})`;
      ctx.fill(sz.path2d);
    }
    for (let i = 0; i < WORLD_MAP.territories.length; i++) {
      const t = WORLD_MAP.territories[i];
      if (!t.path2d) continue;
      const idx = i + 1;
      const r = (idx >> 16) & 255;
      const g = (idx >> 8) & 255;
      const b = idx & 255;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fill(t.path2d);
    }
    hitCanvasRef.current = off;
  }, []);

  // Animate queued arrow dash flow smoothly when pending orders exist
  const totalPendingArrows =
    gameState.pendingOrders.length +
    (gameState.pendingNavalOrders?.length ?? 0) +
    (gameState.pendingAirOrders?.length ?? 0);
  useEffect(() => {
    if (totalPendingArrows === 0) return;
    let raf = 0;
    const step = () => {
      setDashPhase((p) => (p + 0.6) % 24);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [totalPendingArrows]);

  const baseScale = useMemo(
    () => Math.min(size.width / MAP_WIDTH, size.height / MAP_HEIGHT),
    [size.width, size.height]
  );

  // Smoothly focus camera on target province when requested
  useEffect(() => {
    if (!focusTrigger) return;
    const t = WORLD_MAP.byId[focusTrigger.territoryId];
    if (!t) return;
    const targetZoom = Math.max(zoom, 2.2);
    const s = baseScale * targetZoom;
    setZoom(targetZoom);
    setPan({
      x: -(t.centroid[0] - MAP_WIDTH / 2) * s,
      y: -(t.centroid[1] - MAP_HEIGHT / 2) * s,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTrigger]);

  const ownerById = useMemo(() => {
    const map: Record<string, string | null> = {};
    for (const [tid, ts] of Object.entries(gameState.territories)) {
      map[tid] = ts.ownerId;
    }
    return map;
  }, [gameState.territories]);

  const supplyMap = useMemo(() => computeSupplyMap(gameState), [gameState]);

  const nationBorderPath2D = useMemo(() => {
    const d = WORLD_MAP.buildNationBorderPath(ownerById);
    return d ? new Path2D(d) : null;
  }, [ownerById]);

  // Dynamic Empire Name Watermarks
  const empireLabels = useMemo(() => {
    const accum = new Map<string, { sumX: number; sumY: number; sumArea: number; count: number }>();
    for (const t of WORLD_MAP.territories) {
      const ownerId = gameState.territories[t.id]?.ownerId;
      if (!ownerId) continue;
      const weight = Math.max(1, t.area);
      const cur = accum.get(ownerId) ?? { sumX: 0, sumY: 0, sumArea: 0, count: 0 };
      cur.sumX += t.centroid[0] * weight;
      cur.sumY += t.centroid[1] * weight;
      cur.sumArea += weight;
      cur.count += 1;
      accum.set(ownerId, cur);
    }

    const labels: { id: string; name: string; x: number; y: number; fontSize: number }[] = [];
    for (const [nid, stats] of accum.entries()) {
      const nation = gameState.nations[nid];
      if (!nation || nation.isEliminated) continue;
      if (stats.count < 2 && stats.sumArea < 160) continue;
      const fontSize = Math.max(7, Math.min(18, 4.5 + Math.sqrt(stats.sumArea) * 0.16));
      labels.push({
        id: nid,
        name: nation.name.toUpperCase(),
        x: stats.sumX / stats.sumArea,
        y: stats.sumY / stats.sumArea,
        fontSize,
      });
    }
    return labels;
  }, [gameState.territories, gameState.nations]);

  // Selected province & tactical neighbor highlights (includes provinces with player's passing armies)
  const activeSourceId = useMemo(() => {
    if (targetingFromId) return targetingFromId;
    if (selectedTerritoryId && player) {
      const ts = gameState.territories[selectedTerritoryId];
      if (ts?.ownerId === player.id || (ts?.stationedArmies?.[player.id] ?? 0) > 0) {
        return selectedTerritoryId;
      }
    }
    return null;
  }, [targetingFromId, selectedTerritoryId, gameState.territories, player]);

  const activeNeighbors = useMemo(() => {
    if (!activeSourceId) return new Set<string>();
    return new Set(getAllNeighbors(activeSourceId));
  }, [activeSourceId]);

  const playerFrontlineIds = useMemo(() => {
    const set = new Set<string>();
    if (!player) return set;
    for (const t of WORLD_MAP.territories) {
      if (gameState.territories[t.id]?.ownerId !== player.id) continue;
      const bordersForeign = getAllNeighbors(t.id).some(
        (nid) => gameState.territories[nid]?.ownerId !== player.id
      );
      if (bordersForeign) set.add(t.id);
    }
    return set;
  }, [gameState.territories, player]);

  const screenToMapCoords = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const s = baseScale * zoom;
      const mx = MAP_WIDTH / 2 + (sx - size.width / 2 - pan.x) / s;
      const my = MAP_HEIGHT / 2 + (sy - size.height / 2 - pan.y) / s;
      return [mx, my];
    },
    [baseScale, zoom, size.width, size.height, pan.x, pan.y]
  );

  const hitTestMap = useCallback(
    (clientX: number, clientY: number): { kind: 'territory' | 'seaZone'; id: string } | null => {
      const hitCanvas = hitCanvasRef.current;
      const coords = screenToMapCoords(clientX, clientY);
      if (!hitCanvas || !coords) return null;
      const mx = Math.floor(coords[0]);
      const my = Math.floor(coords[1]);
      if (mx < 0 || my < 0 || mx >= MAP_WIDTH || my >= MAP_HEIGHT) return null;
      const ctx = hitCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      const px = ctx.getImageData(mx, my, 1, 1).data;
      if (px[3] < 128) return null;
      const idx = (px[0] << 16) | (px[1] << 8) | px[2];
      if (idx >= SEA_ZONE_HIT_OFFSET) {
        const szIdx = idx - SEA_ZONE_HIT_OFFSET;
        const sz = WORLD_MAP.seaZones[szIdx];
        return sz ? { kind: 'seaZone', id: sz.id } : null;
      }
      const tIdx = idx - 1;
      if (tIdx < 0 || tIdx >= WORLD_MAP.territories.length) return null;
      return { kind: 'territory', id: WORLD_MAP.territories[tIdx].id };
    },
    [screenToMapCoords]
  );

  const getVassalPattern = (ctx: CanvasRenderingContext2D, vassalColor: string, overlordColor: string): CanvasPattern | null => {
    const key = `${vassalColor}|${overlordColor}`;
    const cached = patternCacheRef.current.get(key);
    if (cached) return cached;
    const pCanvas = document.createElement('canvas');
    pCanvas.width = 10;
    pCanvas.height = 10;
    const pCtx = pCanvas.getContext('2d');
    if (!pCtx) return null;
    pCtx.fillStyle = vassalColor;
    pCtx.fillRect(0, 0, 10, 10);
    pCtx.strokeStyle = overlordColor;
    pCtx.lineWidth = 3.2;
    pCtx.globalAlpha = 0.72;
    pCtx.beginPath();
    pCtx.moveTo(-2, 10);
    pCtx.lineTo(10, -2);
    pCtx.moveTo(0, 12);
    pCtx.lineTo(12, 0);
    pCtx.stroke();
    const pat = ctx.createPattern(pCanvas, 'repeat');
    if (pat) patternCacheRef.current.set(key, pat);
    return pat;
  };

  // Main Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(size.width * dpr);
    const targetH = Math.round(size.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Ocean Gradient
    const oceanGrad = ctx.createRadialGradient(
      size.width * 0.5,
      size.height * 0.45,
      size.width * 0.1,
      size.width * 0.5,
      size.height * 0.5,
      size.width * 0.85
    );
    if (displaySettings.oceanStyle === 'midnight') {
      oceanGrad.addColorStop(0, '#0c1f38');
      oceanGrad.addColorStop(1, '#060e1a');
    } else {
      oceanGrad.addColorStop(0, '#0c5c99');
      oceanGrad.addColorStop(1, '#073c68');
    }
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, size.width, size.height);

    const s = baseScale * zoom;
    ctx.save();
    ctx.translate(size.width / 2 + pan.x, size.height / 2 + pan.y);
    ctx.scale(s, s);
    ctx.translate(-MAP_WIDTH / 2, -MAP_HEIGHT / 2);

    // Subtle Graticule Lines
    if (displaySettings.showGrid) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 0.8 / s;
      ctx.setLineDash([5 / s, 7 / s]);
      for (let y = 120; y < MAP_HEIGHT; y += 160) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(MAP_WIDTH, y);
        ctx.stroke();
      }
      for (let x = 200; x < MAP_WIDTH; x += 240) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, MAP_HEIGHT);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 1.5. Voronoi Naval Sea Zones (drawn on ocean BEFORE land provinces so coastlines clip perfectly)
    const showSeaZones = displaySettings.showSeaZones !== false;
    const selectedSzNeighbors = new Set(
      selectedSeaZoneId ? getSeaZoneNeighbors(selectedSeaZoneId) : []
    );
    const activePortSeaZones = new Set(
      activeSourceId ? WORLD_MAP.byId[activeSourceId]?.adjacentSeaZones ?? [] : []
    );
    const selectedSzOcc = selectedSeaZoneId ? (gameState.seaZones ?? {})[selectedSeaZoneId] : null;
    const playerHasFleetInSelectedSz = Boolean(
      player && selectedSzOcc && selectedSzOcc.ownerId === player.id && selectedSzOcc.ships > 0
    );

    if (showSeaZones || selectedSeaZoneId || hoveredSeaZoneId) {
      for (const sz of WORLD_MAP.seaZones) {
        if (!sz.path2d) continue;
        const occ = (gameState.seaZones ?? {})[sz.id] ?? null;
        const occNation = occ ? gameState.nations[occ.ownerId] : null;
        const isSel = sz.id === selectedSeaZoneId;
        const isHov = sz.id === hoveredSeaZoneId;
        const isReachable =
          (playerHasFleetInSelectedSz && selectedSzNeighbors.has(sz.id)) ||
          activePortSeaZones.has(sz.id);

        if (occNation && occ && occ.ships > 0) {
          ctx.save();
          ctx.globalAlpha = isSel ? 0.34 : isHov ? 0.28 : 0.22;
          ctx.fillStyle = occNation.color;
          ctx.fill(sz.path2d);
          ctx.restore();
        }

        if (isSel) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
          ctx.fill(sz.path2d);
        } else if (isReachable) {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
          ctx.fill(sz.path2d);
        } else if (isHov) {
          ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
          ctx.fill(sz.path2d);
        }

        if (showSeaZones || isSel || isReachable || isHov || occNation) {
          ctx.strokeStyle = isSel
            ? 'rgba(56, 189, 248, 0.9)'
            : isReachable
              ? 'rgba(34, 211, 238, 0.72)'
              : occNation && player?.atWarWith.includes(occNation.id)
                ? 'rgba(251, 113, 133, 0.45)'
                : 'rgba(186, 230, 253, 0.18)';
          ctx.lineWidth = (isSel ? 1.8 : isReachable ? 1.4 : 0.75) / s;
          ctx.setLineDash([5 / s, 5 / s]);
          ctx.stroke(sz.path2d);
          ctx.setLineDash([]);
        }
      }
    }

    // 2. Sea Lanes
    if (displaySettings.showSeaLanes !== 'none') {
      for (const seg of WORLD_MAP.seaLaneSegments) {
        const isActive =
          selectedTerritoryId === seg.idA ||
          selectedTerritoryId === seg.idB ||
          targetingFromId === seg.idA ||
          targetingFromId === seg.idB;
        if (displaySettings.showSeaLanes === 'selected' && !isActive) continue;
        ctx.strokeStyle = isActive ? 'rgba(125, 211, 252, 0.92)' : 'rgba(186, 230, 253, 0.16)';
        ctx.lineWidth = (isActive ? 2.0 : 0.75) / s;
        ctx.setLineDash([4 / s, 4 / s]);
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 3. Fill & Configurable Province Borders
    const drawProvBorders =
      displaySettings.provinceBorders !== 'zoom-only' || zoom >= 2.1;
    const provStrokeColor =
      displaySettings.provinceBorders === 'subtle'
        ? 'rgba(10, 18, 34, 0.45)'
        : 'rgba(10, 18, 34, 0.85)';
    const provStrokeWidth =
      displaySettings.provinceBorders === 'subtle'
        ? Math.max(0.45, 0.6 / Math.sqrt(zoom)) / s
        : Math.max(0.75, 0.95 / Math.sqrt(zoom)) / s;
    const isTargeting = Boolean(targetingFromId);

    for (const t of WORLD_MAP.territories) {
      if (!t.path2d) continue;
      const tState = gameState.territories[t.id];
      const owner = tState && tState.ownerId ? gameState.nations[tState.ownerId] : null;

      let fillStyle: string | CanvasPattern = '#3a4659';
      if (mapMode === 'terrain') {
        fillStyle = TERRAIN_DEFS[t.terrain]?.color ?? '#65a30d';
      } else if (tState && !owner) {
        if (mapMode === 'economy') {
          const ratio = Math.min(1, tState.economy / 16);
          fillStyle = `rgb(${Math.round(18 + (1 - ratio) * 20)},${Math.round(65 + ratio * 155)},${Math.round(70 + ratio * 55)})`;
        } else if (mapMode === 'diplomatic' || mapMode === 'military') {
          fillStyle = '#1f2937';
        } else {
          fillStyle = '#3a4659';
        }
      } else if (tState && owner) {
        if (mapMode === 'supply') {
          fillStyle = supplyMap[t.id] ? '#10b981' : '#e11d48';
        } else if (mapMode === 'unrest') {
          const u = tState.unrest ?? 0;
          fillStyle = u >= 70 ? '#dc2626' : u >= 40 ? '#f59e0b' : u >= 15 ? '#eab308' : '#10b981';
        } else if (mapMode === 'economy') {
          const ratio = Math.min(1, tState.economy / 16);
          fillStyle = `rgb(${Math.round(18 + (1 - ratio) * 20)},${Math.round(65 + ratio * 155)},${Math.round(70 + ratio * 55)})`;
        } else if (mapMode === 'military') {
          const ratio = Math.min(1, tState.troops / 45);
          fillStyle = `rgb(${Math.round(65 + ratio * 185)},${Math.round(35 + (1 - ratio) * 55)},${Math.round(55 + (1 - ratio) * 45)})`;
        } else if (mapMode === 'diplomatic' && player) {
          if (owner.id === player.id) fillStyle = '#2563eb';
          else if (owner.overlordId === player.id) fillStyle = '#0891b2';
          else if (player.overlordId === owner.id) fillStyle = '#d97706';
          else if (player.allies.includes(owner.id)) fillStyle = '#10b981';
          else if (player.atWarWith.includes(owner.id)) fillStyle = '#dc2626';
          else if (player.tradePacts.includes(owner.id)) fillStyle = '#8b5cf6';
          else fillStyle = '#334155';
        } else if (owner.overlordId && gameState.nations[owner.overlordId]) {
          fillStyle = getVassalPattern(ctx, owner.color, gameState.nations[owner.overlordId].color) ?? owner.color;
        } else {
          fillStyle = owner.color;
        }
      }

      const dimForTargeting = isTargeting && targetingFromId !== t.id && !activeNeighbors.has(t.id);
      ctx.globalAlpha = dimForTargeting ? 0.56 : hoveredId === t.id ? 1.0 : !owner ? 0.82 : 0.92;
      ctx.fillStyle = fillStyle;
      ctx.fill(t.path2d);

      // Province border (crisp, subtle, or zoom-only)
      if (drawProvBorders) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = provStrokeColor;
        ctx.lineWidth = provStrokeWidth;
        ctx.stroke(t.path2d);
      }
    }

    // 4. Bold International Borders & Coastlines
    if (nationBorderPath2D) {
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = Math.max(1.85, 2.35 / Math.sqrt(zoom)) / s;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke(nationBorderPath2D);
    }

    // 5. Tactical Province Selection & Adjacent Attack/Move/Colonize Highlights
    if (!editorPaintMode && activeSourceId) {
      for (const nid of activeNeighbors) {
        const nt = WORLD_MAP.byId[nid];
        const nState = gameState.territories[nid];
        if (!nt?.path2d || !nState) continue;
        const nOwner = nState.ownerId;
        const friendly = nOwner === player?.id;
        const canPass = Boolean(nOwner && !friendly && player && hasMilitaryAccess(gameState, player.id, nOwner));
        const unclaimed = nOwner === null;
        const ally = Boolean(nOwner && !canPass && player?.allies.includes(nOwner));
        ctx.strokeStyle = friendly
          ? '#38bdf8'
          : canPass
            ? '#2dd4bf'
            : unclaimed
              ? '#fbbf24'
              : ally
                ? '#34d399'
                : '#f43f5e';
        ctx.lineWidth = 2.4 / s;
        ctx.stroke(nt.path2d);
      }
    }

    if (hoveredId && hoveredId !== selectedTerritoryId) {
      const ht = WORLD_MAP.byId[hoveredId];
      if (ht?.path2d) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
        ctx.lineWidth = 2.0 / s;
        ctx.stroke(ht.path2d);
      }
    }

    if (selectedTerritoryId) {
      const st = WORLD_MAP.byId[selectedTerritoryId];
      if (st?.path2d) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.9 / s;
        ctx.stroke(st.path2d);
      }
    }

    // 6. Empire Name Watermarks
    if (mapMode !== 'terrain' && displaySettings.showEmpireNames) {
      const empAlpha = zoom <= 2.4 ? 0.52 : Math.max(0.1, 0.52 - (zoom - 2.4) * 0.25);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lbl of empireLabels) {
        ctx.font = `700 ${lbl.fontSize}px Cinzel, Georgia, serif`;
        ctx.strokeStyle = `rgba(3, 8, 18, ${empAlpha * 0.92})`;
        ctx.lineWidth = 2.4 / s;
        ctx.strokeText(lbl.name, lbl.x, lbl.y);
        ctx.fillStyle = `rgba(248, 250, 252, ${empAlpha})`;
        ctx.fillText(lbl.name, lbl.x, lbl.y);
      }
    }

    // 7. Zoom-Adaptive Province Names
    const badgeScale = Math.max(0.32, Math.min(1.0, 1 / Math.pow(zoom, 0.5))) / baseScale;
    if (displaySettings.showProvinceNames && zoom >= 2.35) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.font = `600 ${10 * badgeScale}px Inter, system-ui, sans-serif`;
      for (const t of WORLD_MAP.territories) {
        if (t.area < 3 && zoom < 3.8) continue;
        const yPos = t.centroid[1] - 7 * badgeScale;
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
        ctx.lineWidth = 2.5 / s;
        ctx.strokeText(t.name, t.centroid[0], yPos);
        ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
        ctx.fillText(t.name, t.centroid[0], yPos);
      }
    }

    // 8. Overlord -> Vassal Tethers in Diplomatic Mode
    if (mapMode === 'diplomatic') {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.0 / s;
      ctx.setLineDash([5 / s, 4 / s]);
      for (const v of Object.values(gameState.nations)) {
        if (v.isEliminated || !v.overlordId) continue;
        const ov = gameState.nations[v.overlordId];
        if (!ov?.capitalId || !v.capitalId) continue;
        const c1 = WORLD_MAP.byId[ov.capitalId]?.centroid;
        const c2 = WORLD_MAP.byId[v.capitalId]?.centroid;
        if (!c1 || !c2) continue;
        ctx.beginPath();
        ctx.moveTo(c1[0], c1[1]);
        ctx.quadraticCurveTo((c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2 - 28, c2[0], c2[1]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // 9. Last-Turn Battle Arrows
    for (const b of gameState.lastTurnBattles) {
      const fromC = WORLD_MAP.byId[b.fromId]?.centroid;
      const toC = WORLD_MAP.byId[b.toId]?.centroid;
      if (!fromC || !toC) continue;
      const col = b.won ? '#4ade80' : '#f87171';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2 / s;
      ctx.beginPath();
      ctx.moveTo(fromC[0], fromC[1]);
      ctx.lineTo(toC[0], toC[1]);
      ctx.stroke();
      drawArrowHead(ctx, fromC[0], fromC[1], toC[0], toC[1], 7 / s, col);
    }

    // 10. Pending Player Province Orders (Crimson Attacks, Amber Colonization, Sky-Blue Marches)
    for (const ord of gameState.pendingOrders) {
      const fromC = WORLD_MAP.byId[ord.fromId]?.centroid;
      const toC = WORLD_MAP.byId[ord.toId]?.centroid;
      if (!fromC || !toC) continue;
      const targetOwner = gameState.territories[ord.toId]?.ownerId ?? null;
      const isFriendly = targetOwner === ord.nationId;
      const isPass = Boolean(targetOwner && !isFriendly && hasMilitaryAccess(gameState, ord.nationId, targetOwner));
      const isUnclaimed = targetOwner === null;
      const col = isFriendly ? '#38bdf8' : isPass ? '#2dd4bf' : isUnclaimed ? '#fbbf24' : '#fb7185';

      ctx.strokeStyle = col;
      ctx.lineWidth = 2.8 / s;
      ctx.setLineDash([7 / s, 5 / s]);
      ctx.lineDashOffset = -dashPhase / s;
      ctx.beginPath();
      ctx.moveTo(fromC[0], fromC[1]);
      ctx.lineTo(toC[0], toC[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      drawArrowHead(ctx, fromC[0], fromC[1], toC[0], toC[1], 8.5 / s, col);

      const mx = (fromC[0] + toC[0]) / 2;
      const my = (fromC[1] + toC[1]) / 2;
      const pillW = 28 * badgeScale;
      const pillH = 15 * badgeScale;
      drawRoundedRect(ctx, mx - pillW / 2, my - pillH / 2, pillW, pillH, 7 * badgeScale);
      ctx.fillStyle = '#09111e';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.4 / s;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${9.5 * badgeScale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${isFriendly ? '' : isPass ? '➜' : isUnclaimed ? '⚑' : '⚔'}${ord.troops}`, mx, my);
    }

    // 11. Capital Flag Badges & Strategic Troop Pills
    for (const n of Object.values(gameState.nations)) {
      if (n.isEliminated || !n.capitalId) continue;
      const capStatic = WORLD_MAP.byId[n.capitalId];
      const capState = gameState.territories[n.capitalId];
      if (!capStatic || !capState) continue;

      const isSelectedOrAdj = selectedTerritoryId === n.capitalId || activeNeighbors.has(n.capitalId);
      if (displaySettings.mapBadges === 'selected-only' && !isSelectedOrAdj) continue;

      const showCap =
        displaySettings.mapBadges === 'capitals'
          ? n.isPlayer || Boolean(n.overlordId) || capStatic.area > 95 || isSelectedOrAdj
          : n.isPlayer || Boolean(n.overlordId) || capStatic.area > 75 || zoom >= 1.6;
      if (!showCap && !isSelectedOrAdj) continue;

      const [cx, cy] = capStatic.centroid;
      const fw = 22 * badgeScale;
      const fh = 15 * badgeScale;
      const fx = cx - fw / 2;
      const fy = cy - fh - 1 * badgeScale;

      ctx.fillStyle = n.color;
      ctx.fillRect(fx, fy, fw, fh);
      const img = getOrLoadFlagImage(n.flag, () => setFlagLoadTick((v) => v + 1));
      if (img) {
        ctx.drawImage(img, fx, fy, fw, fh);
      }
      ctx.strokeStyle = n.isPlayer ? '#facc15' : 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.1 / s;
      ctx.strokeRect(fx, fy, fw, fh);

      // Capital troop pill
      const pw = 24 * badgeScale;
      const ph = 12 * badgeScale;
      drawRoundedRect(ctx, cx - pw / 2, cy + 2 * badgeScale, pw, ph, 5 * badgeScale);
      ctx.fillStyle = n.isPlayer ? '#1e3a8a' : n.overlordId ? '#0e7490' : '#0f172a';
      ctx.fill();
      ctx.strokeStyle = n.isPlayer ? '#facc15' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.9 / s;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${8.5 * badgeScale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(capState.troops), cx, cy + 2 * badgeScale + ph / 2);
    }

    // Non-capital troop pills (selected, neighbors, player frontline, or zoomed in)
    for (const t of WORLD_MAP.territories) {
      const tState = gameState.territories[t.id];
      if (!tState) continue;
      const owner = tState.ownerId ? gameState.nations[tState.ownerId] : null;
      if (owner && owner.capitalId === t.id) continue;

      const isNeighbor = activeNeighbors.has(t.id);
      const isFront = playerFrontlineIds.has(t.id);
      const show = !owner
        ? selectedTerritoryId === t.id || isNeighbor || hoveredId === t.id
        : displaySettings.mapBadges === 'all'
          ? selectedTerritoryId === t.id ||
            hoveredId === t.id ||
            isNeighbor ||
            (isFront && zoom >= 1.25) ||
            zoom >= 2.25
          : selectedTerritoryId === t.id || isNeighbor || hoveredId === t.id;
      if (!show) continue;

      const [cx, cy] = t.centroid;
      const pw = 21 * badgeScale;
      const ph = 11.5 * badgeScale;
      drawRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 5 * badgeScale);
      ctx.fillStyle = '#09111e';
      ctx.fill();
      ctx.strokeStyle = !owner
        ? '#fbbf24'
        : isNeighbor
          ? owner.id === player?.id
            ? '#38bdf8'
            : '#f43f5e'
          : owner.isPlayer
            ? '#facc15'
            : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = (isNeighbor ? 1.4 : 0.9) / s;
      ctx.stroke();

      ctx.fillStyle = !owner ? '#fde68a' : '#f8fafc';
      ctx.font = `700 ${8.2 * badgeScale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(!owner ? '⚑' : String(tState.troops), cx, cy);

      // Passing foreign army badge if player has troops stationed here
      const playerPassCount = player && tState.ownerId !== player.id ? tState.stationedArmies?.[player.id] ?? 0 : 0;
      if (playerPassCount > 0) {
        const bpw = 28 * badgeScale;
        const bph = 11 * badgeScale;
        const bx = cx - bpw / 2;
        const by = cy + ph / 2 + 1.5 * badgeScale;
        drawRoundedRect(ctx, bx, by, bpw, bph, 4 * badgeScale);
        ctx.fillStyle = '#042f2e';
        ctx.fill();
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 1.1 / s;
        ctx.stroke();
        ctx.fillStyle = '#99f6e4';
        ctx.font = `700 ${7.8 * badgeScale}px Inter, system-ui, sans-serif`;
        ctx.fillText(`🚩${playerPassCount}`, cx, by + bph / 2);
      }
    }

    // 11b. Always show passing army badges for player troops stationed on foreign provinces
    if (player) {
      for (const t of WORLD_MAP.territories) {
        const ts = gameState.territories[t.id];
        if (!ts || ts.ownerId === player.id) continue;
        const count = ts.stationedArmies?.[player.id] ?? 0;
        if (count <= 0) continue;
        const [cx, cy] = t.centroid;
        const bpw = 30 * badgeScale;
        const bph = 12 * badgeScale;
        drawRoundedRect(ctx, cx - bpw / 2, cy - bph / 2, bpw, bph, 5 * badgeScale);
        ctx.fillStyle = '#042f2e';
        ctx.fill();
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 1.3 / s;
        ctx.stroke();
        ctx.fillStyle = '#99f6e4';
        ctx.font = `700 ${8.0 * badgeScale}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`🚩${count}`, cx, cy);
      }
    }

    // 12. Highlight coastal provinces reachable for amphibious landing when a Sea Zone with embarked troops is selected
    const selectedSzState = selectedSeaZoneId ? (gameState.seaZones ?? {})[selectedSeaZoneId] : null;
    const selectedPlayerFleet =
      player && selectedSzState && selectedSzState.ownerId === player.id ? selectedSzState : null;
    if (!editorPaintMode && selectedSeaZoneId && selectedPlayerFleet && selectedPlayerFleet.embarkedTroops > 0) {
      const sz = WORLD_MAP.seaZoneById[selectedSeaZoneId];
      for (const pid of sz?.coastalProvinces ?? []) {
        const pt = WORLD_MAP.byId[pid];
        const ps = gameState.territories[pid];
        if (!pt?.path2d || !ps) continue;
        const canPass = Boolean(ps.ownerId && player && ps.ownerId !== player.id && hasMilitaryAccess(gameState, player.id, ps.ownerId));
        ctx.strokeStyle =
          ps.ownerId === player?.id
            ? '#38bdf8'
            : canPass
              ? '#2dd4bf'
              : ps.ownerId === null
                ? '#fbbf24'
                : '#f43f5e';
        ctx.lineWidth = 2.0 / s;
        ctx.stroke(pt.path2d);
      }
    }

    // 13. Subtle Sea Zone Watermark Labels
    if (showSeaZones && displaySettings.showEmpireNames && zoom < 3.2) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `italic 600 ${Math.max(6.8, 8.2 / Math.pow(zoom, 0.35))}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
      for (const sz of WORLD_MAP.seaZones) {
        if (zoom < 1.3 && !((gameState.seaZones ?? {})[sz.id])) continue;
        ctx.fillText(sz.name.toUpperCase(), sz.centroid[0], sz.centroid[1] + (zoom < 1.5 ? 14 : 18));
      }
    }

    // 13b. Last-Turn Naval Battle Arrows
    for (const nb of gameState.lastTurnNavalBattles ?? []) {
      const fromPt = WORLD_MAP.seaZoneById[nb.fromId]?.centroid;
      const toPt = WORLD_MAP.seaZoneById[nb.toId]?.centroid;
      if (!fromPt || !toPt || nb.fromId === nb.toId) continue;
      if (Math.abs(toPt[0] - fromPt[0]) > MAP_WIDTH * 0.55) continue;
      const col = nb.won ? '#4ade80' : '#f87171';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.0 / s;
      ctx.beginPath();
      ctx.moveTo(fromPt[0], fromPt[1]);
      ctx.lineTo(toPt[0], toPt[1]);
      ctx.stroke();
      drawArrowHead(ctx, fromPt[0], fromPt[1], toPt[0], toPt[1], 7 / s, col);
    }

    // 14. Pending Naval Order Arrows (Sail / Naval Assault / Embark / Disembark)
    for (const nord of gameState.pendingNavalOrders ?? []) {
      const fromPt =
        nord.kind === 'embark'
          ? WORLD_MAP.byId[nord.fromId]?.centroid
          : WORLD_MAP.seaZoneById[nord.fromId]?.centroid;
      const toPt =
        nord.kind === 'disembark'
          ? WORLD_MAP.byId[nord.toId]?.centroid
          : WORLD_MAP.seaZoneById[nord.toId]?.centroid;
      if (!fromPt || !toPt) continue;
      if (Math.abs(toPt[0] - fromPt[0]) > MAP_WIDTH * 0.55) continue; // skip trans-Pacific wrap line

      const destSeaOcc = nord.kind === 'sail' ? (gameState.seaZones ?? {})[nord.toId] ?? null : null;
      const isNavalAssault = Boolean(destSeaOcc && destSeaOcc.ownerId !== nord.nationId);
      const targetOwner = nord.kind === 'disembark' ? gameState.territories[nord.toId]?.ownerId ?? null : null;
      const isPassLand = Boolean(targetOwner && targetOwner !== nord.nationId && hasMilitaryAccess(gameState, nord.nationId, targetOwner));
      const col =
        nord.kind === 'sail'
          ? isNavalAssault
            ? '#fb7185'
            : '#22d3ee'
          : nord.kind === 'embark'
            ? '#2dd4bf'
            : targetOwner === nord.nationId
              ? '#38bdf8'
              : isPassLand
                ? '#2dd4bf'
                : targetOwner === null
                  ? '#fbbf24'
                  : '#fb7185';

      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6 / s;
      ctx.setLineDash([6 / s, 4 / s]);
      ctx.lineDashOffset = -dashPhase / s;
      ctx.beginPath();
      ctx.moveTo(fromPt[0], fromPt[1]);
      ctx.lineTo(toPt[0], toPt[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      drawArrowHead(ctx, fromPt[0], fromPt[1], toPt[0], toPt[1], 8.5 / s, col);

      const mx = (fromPt[0] + toPt[0]) / 2;
      const my = (fromPt[1] + toPt[1]) / 2;
      const txt =
        nord.kind === 'sail'
          ? `${isNavalAssault ? '⚓⚔' : '⚓'}${nord.ships}${nord.troops > 0 ? `+${nord.troops}` : ''}`
          : nord.kind === 'embark'
            ? `⚓↑${nord.troops}`
            : `⚓⚔${nord.troops}`;
      const pillW = Math.max(30, txt.length * 6.2) * badgeScale;
      const pillH = 15 * badgeScale;
      drawRoundedRect(ctx, mx - pillW / 2, my - pillH / 2, pillW, pillH, 7 * badgeScale);
      ctx.fillStyle = '#071525';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3 / s;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${8.8 * badgeScale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, mx, my);
    }

    // 15. Single Fleet Badge inside each occupied Sea Zone
    const seaZonesState = gameState.seaZones ?? {};
    for (const sz of WORLD_MAP.seaZones) {
      const occ = seaZonesState[sz.id];
      if (!occ || occ.ships <= 0) continue;
      const nation = gameState.nations[occ.ownerId];
      if (!nation) continue;

      const label = occ.embarkedTroops > 0 ? `⚓${occ.ships} ⚔${occ.embarkedTroops}` : `⚓${occ.ships}`;
      const pillW = (occ.embarkedTroops > 0 ? 58 : 38) * badgeScale;
      const pillH = 15 * badgeScale;
      const px = sz.centroid[0] - pillW / 2;
      const py = sz.centroid[1] - pillH / 2;

      drawRoundedRect(ctx, px, py, pillW, pillH, 5 * badgeScale);
      ctx.fillStyle = occ.ownerId === player?.id ? '#0c2447' : '#081220';
      ctx.fill();
      ctx.strokeStyle =
        occ.ownerId === player?.id
          ? '#facc15'
          : player?.atWarWith.includes(occ.ownerId)
            ? '#fb7185'
            : '#38bdf8';
      ctx.lineWidth = (occ.ownerId === player?.id ? 1.5 : 1.0) / s;
      ctx.stroke();

      // Mini flag inside badge
      const fw = 12 * badgeScale;
      const fh = 8.5 * badgeScale;
      const fx = px + 3 * badgeScale;
      const fy = py + (pillH - fh) / 2;
      ctx.fillStyle = nation.color;
      ctx.fillRect(fx, fy, fw, fh);
      const img = getOrLoadFlagImage(nation.flag, () => setFlagLoadTick((v) => v + 1));
      if (img) ctx.drawImage(img, fx, fy, fw, fh);

      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${7.8 * badgeScale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, fx + fw + 3 * badgeScale, py + pillH / 2);
    }

    // 16. Aviation: Operational Air Range Circle when targeting an air mission
    if (airTargeting && player) {
      const originC = WORLD_MAP.byId[airTargeting.fromId]?.centroid;
      if (originC) {
        const range = getAirRange(player);
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
        ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
        ctx.lineWidth = 2.0 / s;
        ctx.setLineDash([7 / s, 5 / s]);
        ctx.beginPath();
        ctx.arc(originC[0], originC[1], range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // 17. Last-Turn Air Battle Arcs
    for (const ab of gameState.lastTurnAirBattles ?? []) {
      const fromPt = WORLD_MAP.byId[ab.fromId]?.centroid;
      const toPt = WORLD_MAP.byId[ab.toId]?.centroid;
      if (!fromPt || !toPt || ab.fromId === ab.toId) continue;
      if (Math.abs(toPt[0] - fromPt[0]) > MAP_WIDTH * 0.55) continue;
      const mx = (fromPt[0] + toPt[0]) / 2;
      const my = (fromPt[1] + toPt[1]) / 2 - 22;
      ctx.strokeStyle = ab.kind === 'strat_bomb' ? '#fb923c' : ab.won ? '#38bdf8' : '#f87171';
      ctx.lineWidth = 1.6 / s;
      ctx.beginPath();
      ctx.moveTo(fromPt[0], fromPt[1]);
      ctx.quadraticCurveTo(mx, my, toPt[0], toPt[1]);
      ctx.stroke();
    }

    // 18. Pending Air Mission Arcs
    for (const aord of gameState.pendingAirOrders ?? []) {
      const fromPt = WORLD_MAP.byId[aord.fromId]?.centroid;
      const toPt = WORLD_MAP.byId[aord.toId]?.centroid;
      if (!fromPt || !toPt) continue;
      if (Math.abs(toPt[0] - fromPt[0]) > MAP_WIDTH * 0.55) continue;
      const mx = (fromPt[0] + toPt[0]) / 2;
      const my = (fromPt[1] + toPt[1]) / 2 - 28;
      const col =
        aord.kind === 'strat_bomb'
          ? '#fb923c'
          : aord.kind === 'cas'
            ? '#fb7185'
            : aord.kind === 'air_superiority'
              ? '#38bdf8'
              : '#34d399';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2 / s;
      ctx.setLineDash([5 / s, 4 / s]);
      ctx.lineDashOffset = -dashPhase / s;
      ctx.beginPath();
      ctx.moveTo(fromPt[0], fromPt[1]);
      ctx.quadraticCurveTo(mx, my, toPt[0], toPt[1]);
      ctx.stroke();
      ctx.setLineDash([]);

      const label = `${aord.kind === 'strat_bomb' ? '💣' : '✈'}${aord.aircraft}`;
      const pillW = 28 * badgeScale;
      const pillH = 14 * badgeScale;
      const px = mx;
      const py = my + 12;
      drawRoundedRect(ctx, px - pillW / 2, py - pillH / 2, pillW, pillH, 6 * badgeScale);
      ctx.fillStyle = '#081726';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2 / s;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `700 ${8.0 * badgeScale}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, px, py);
    }

    // 19. Stationed Player Aircraft Badges on airbase provinces
    if (player && displaySettings.mapBadges !== 'selected-only') {
      for (const t of WORLD_MAP.territories) {
        const ts = gameState.territories[t.id];
        if (!ts || ts.ownerId !== player.id || !(ts.aircraft && ts.aircraft > 0)) continue;
        const [cx, cy] = t.centroid;
        const bx = cx + 12 * badgeScale;
        const by = cy - 11 * badgeScale;
        const bw = 24 * badgeScale;
        const bh = 11 * badgeScale;
        drawRoundedRect(ctx, bx - bw / 2, by - bh / 2, bw, bh, 4 * badgeScale);
        ctx.fillStyle = '#083344';
        ctx.fill();
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 1.0 / s;
        ctx.stroke();
        ctx.fillStyle = '#a5f3fc';
        ctx.font = `700 ${7.5 * badgeScale}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`✈${ts.aircraft}`, bx, by);
      }
    }

    // 20. Supply Warning Dots (unsupplied player provinces)
    if (player && mapMode === 'political') {
      ctx.fillStyle = '#f43f5e';
      for (const t of WORLD_MAP.territories) {
        const ts = gameState.territories[t.id];
        if (!ts || ts.ownerId !== player.id || supplyMap[t.id]) continue;
        ctx.beginPath();
        ctx.arc(t.centroid[0] - 10 * badgeScale, t.centroid[1] - 10 * badgeScale, 3.2 * badgeScale, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 21. Rally Point Beacon
    if (player?.rallyPointId) {
      const rp = WORLD_MAP.byId[player.rallyPointId];
      if (rp) {
        const [rx, ry] = rp.centroid;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.0 / s;
        ctx.beginPath();
        ctx.arc(rx, ry, 11 * badgeScale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(rx, ry, 16 * badgeScale, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
        ctx.stroke();
      }
    }

    // 22. Nuclear Strike Blast Rings
    for (const nk of gameState.lastTurnNukes ?? []) {
      const nt = WORLD_MAP.byId[nk.toId];
      if (!nt) continue;
      const [nx, ny] = nt.centroid;
      const grad = ctx.createRadialGradient(nx, ny, 2, nx, ny, 38 * badgeScale);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      grad.addColorStop(0.4, 'rgba(249, 115, 22, 0.7)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(nx, ny, 38 * badgeScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2 / s;
      ctx.beginPath();
      ctx.arc(nx, ny, 20 * badgeScale, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }, [
    size,
    zoom,
    pan,
    baseScale,
    gameState,
    mapMode,
    supplyMap,
    selectedTerritoryId,
    selectedSeaZoneId,
    targetingFromId,
    airTargeting,
    hoveredId,
    hoveredSeaZoneId,
    activeSourceId,
    activeNeighbors,
    playerFrontlineIds,
    nationBorderPath2D,
    empireLabels,
    flagLoadTick,
    dashPhase,
    editorPaintMode,
    player,
    displaySettings,
  ]);

  const wheelStateRef = useRef({ zoom, pan, baseScale, size });
  wheelStateRef.current = { zoom, pan, baseScale, size };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { zoom: curZoom, pan: curPan, baseScale: curBase, size: curSize } = wheelStateRef.current;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const oldS = curBase * curZoom;
      const mx = MAP_WIDTH / 2 + (sx - curSize.width / 2 - curPan.x) / oldS;
      const my = MAP_HEIGHT / 2 + (sy - curSize.height / 2 - curPan.y) / oldS;

      const factor = e.deltaY < 0 ? 1.18 : 0.85;
      const nextZoom = Math.min(12, Math.max(0.85, curZoom * factor));
      const newS = curBase * nextZoom;

      setZoom(nextZoom);
      setPan({
        x: sx - curSize.width / 2 - (mx - MAP_WIDTH / 2) * newS,
        y: sy - curSize.height / 2 - (my - MAP_HEIGHT / 2) * newS,
      });
    };
    canvas.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onNativeWheel);
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      const dx = e.clientX - dragOrigin.current.x;
      const dy = e.clientY - dragOrigin.current.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragOrigin.current.moved = true;
      }
      setPan({
        x: dragOrigin.current.panX + dx,
        y: dragOrigin.current.panY + dy,
      });
      return;
    }
    const hit = hitTestMap(e.clientX, e.clientY);
    if (!hit) {
      if (hoveredId !== null) setHoveredId(null);
      if (hoveredSeaZoneId !== null) setHoveredSeaZoneId(null);
      return;
    }
    if (hit.kind === 'territory') {
      if (hit.id !== hoveredId) setHoveredId(hit.id);
      if (hoveredSeaZoneId !== null) setHoveredSeaZoneId(null);
    } else {
      if (hoveredId !== null) setHoveredId(null);
      if (hit.id !== hoveredSeaZoneId) setHoveredSeaZoneId(hit.id);
    }
  };

  const dispatchProvinceAttack = (fromId: string, toId: string) => {
    const t = gameState.territories[fromId];
    if (!t || !player) return;
    const isOwner = t.ownerId === player.id;
    const pool = isOwner ? Math.max(0, t.troops - 1) : t.stationedArmies?.[player.id] ?? 0;
    const alreadyQueued = gameState.pendingOrders
      .filter((o) => o.fromId === fromId && o.nationId === player.id)
      .reduce((acc, o) => acc + o.troops, 0);
    const avail = Math.max(0, pool - alreadyQueued);
    if (avail <= 0) return;
    const troops = Math.max(1, Math.round(avail * attackRatio));
    onProvinceOrder(fromId, toId, troops, player.id);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const wasMoved = dragOrigin.current.moved;
    setIsDragging(false);
    if (wasMoved) return;

    const hit = hitTestMap(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.kind === 'seaZone') {
      if (!editorPaintMode) {
        onCancelTargeting();
        onSelectSeaZone(hit.id);
      }
      return;
    }

    const tid = hit.id;
    if (!editorPaintMode && airTargeting && player) {
      if (isInAirRange(airTargeting.fromId, tid, player)) {
        onAirOrder({
          nationId: player.id,
          kind: airTargeting.kind,
          fromId: airTargeting.fromId,
          toId: tid,
          aircraft: airTargeting.aircraft,
        });
      }
      onCancelAirTargeting();
      return;
    }

    if (!editorPaintMode && targetingFromId && activeNeighbors.has(tid)) {
      dispatchProvinceAttack(targetingFromId, tid);
      onCancelTargeting();
      return;
    }

    onSelectSeaZone(null);
    onSelectTerritory(tid);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (editorPaintMode || !player) return;
    const hit = hitTestMap(e.clientX, e.clientY);
    if (!hit) return;

    // Right-click from selected owned/passing coastal province -> embark onto bordering Sea Zone
    if (hit.kind === 'seaZone' && activeSourceId) {
      const portStat = WORLD_MAP.byId[activeSourceId];
      const portState = gameState.territories[activeSourceId];
      const occ = (gameState.seaZones ?? {})[hit.id] ?? null;
      if (portStat?.adjacentSeaZones.includes(hit.id) && portState && occ && occ.ownerId === player.id && occ.ships > 0) {
        const isOwner = portState.ownerId === player.id;
        const pool = isOwner ? Math.max(0, portState.troops - 1) : portState.stationedArmies?.[player.id] ?? 0;
        const queuedLand = gameState.pendingOrders.filter((o) => o.fromId === activeSourceId && o.nationId === player.id).reduce((a, o) => a + o.troops, 0);
        const queuedEmb = (gameState.pendingNavalOrders ?? [])
          .filter((o) => o.kind === 'embark' && o.fromId === activeSourceId && o.nationId === player.id)
          .reduce((a, o) => a + o.troops, 0);
        const avail = Math.max(0, pool - queuedLand - queuedEmb);
        const freeCap = Math.max(0, occ.ships * SHIP_TRANSPORT_CAPACITY - occ.embarkedTroops);
        const send = Math.min(freeCap, Math.max(1, Math.round(avail * attackRatio)));
        if (send > 0) {
          onNavalOrder({ nationId: player.id, kind: 'embark', fromId: activeSourceId, toId: hit.id, ships: 0, troops: send });
        }
        return;
      }
    }

    // Right-click from selected Sea Zone with player fleet
    if (selectedSeaZoneId) {
      const occ = (gameState.seaZones ?? {})[selectedSeaZoneId] ?? null;
      if (occ && occ.ownerId === player.id && occ.ships > 0) {
        if (hit.kind === 'seaZone' && getSeaZoneNeighbors(selectedSeaZoneId).includes(hit.id)) {
          onNavalOrder({
            nationId: player.id,
            kind: 'sail',
            fromId: selectedSeaZoneId,
            toId: hit.id,
            ships: occ.ships,
            troops: Math.min(occ.embarkedTroops, occ.ships * SHIP_TRANSPORT_CAPACITY),
          });
          return;
        }
        if (
          hit.kind === 'territory' &&
          occ.embarkedTroops > 0 &&
          WORLD_MAP.seaZoneById[selectedSeaZoneId]?.coastalProvinces.includes(hit.id)
        ) {
          onNavalOrder({
            nationId: player.id,
            kind: 'disembark',
            fromId: selectedSeaZoneId,
            toId: hit.id,
            ships: 0,
            troops: occ.embarkedTroops,
          });
          return;
        }
      }
    }

    // Default: land attack/march from selected owned province
    if (hit.kind === 'territory' && activeSourceId && activeNeighbors.has(hit.id)) {
      dispatchProvinceAttack(activeSourceId, hit.id);
    }
  };

  const resetCamera = () => {
    setZoom(1.04);
    setPan({ x: 0, y: 0 });
  };

  const hoveredStatic = hoveredId ? WORLD_MAP.byId[hoveredId] : null;
  const hoveredState = hoveredId ? gameState.territories[hoveredId] : null;
  const hoveredOwner = hoveredState?.ownerId ? gameState.nations[hoveredState.ownerId] : null;
  const hoveredOverlord = hoveredOwner?.overlordId ? gameState.nations[hoveredOwner.overlordId] : null;
  const hoveredTerrain = hoveredStatic ? TERRAIN_DEFS[hoveredStatic.terrain] : null;

  const selectedStatic = selectedTerritoryId ? WORLD_MAP.byId[selectedTerritoryId] : null;
  const selectedOwned = Boolean(
    selectedTerritoryId && player && gameState.territories[selectedTerritoryId]?.ownerId === player.id
  );
  const selectedQueued = selectedTerritoryId
    ? gameState.pendingOrders.filter((o) => o.fromId === selectedTerritoryId).reduce((a, o) => a + o.troops, 0)
    : 0;
  const selectedAvail = selectedTerritoryId
    ? Math.max(0, (gameState.territories[selectedTerritoryId]?.troops ?? 0) - 1 - selectedQueued)
    : 0;

  return (
    <div ref={containerRef} className="relative w-full h-full bg-[#073c68] overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${
          isDragging ? 'cursor-grabbing' : targetingFromId ? 'cursor-crosshair' : 'cursor-pointer'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          setIsDragging(false);
          setHoveredId(null);
          setHoveredSeaZoneId(null);
        }}
        onContextMenu={handleContextMenu}
      />

      {/* Targeting Banner */}
      {targetingFromId && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 glass-panel px-4 py-2 rounded-full flex items-center gap-2 text-xs text-rose-200 border-rose-400/50">
          <Crosshair className="w-4 h-4 text-rose-400 animate-pulse" />
          <span>
            Click any highlighted province bordering{' '}
            <strong className="text-white">{WORLD_MAP.byId[targetingFromId]?.name}</strong> to attack or march (Esc to cancel)
          </span>
        </div>
      )}

      {/* Air Mission Targeting Banner */}
      {airTargeting && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 glass-panel px-4 py-2 rounded-full flex items-center gap-2 text-xs text-cyan-100 border-cyan-400/60">
          <Crosshair className="w-4 h-4 text-cyan-400 animate-pulse" />
          <span>
            Click any province inside the cyan circle to launch{' '}
            <strong className="text-white">
              {airTargeting.kind.replace('_', ' ').toUpperCase()} ({airTargeting.aircraft} sq)
            </strong>{' '}
            from {WORLD_MAP.byId[airTargeting.fromId]?.name} (Esc to cancel)
          </span>
        </div>
      )}

      {/* Floating Province Attack Bar when own province is selected */}
      {!editorPaintMode && selectedOwned && selectedStatic && !targetingFromId && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 glass-panel rounded-2xl px-3.5 py-2 flex flex-wrap items-center gap-3 max-w-[92vw]">
          <div className="flex items-center gap-1.5 text-xs">
            <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="text-slate-200">
              <strong className="text-amber-200">{selectedStatic.name}</strong>
              <span className="text-slate-400 hidden md:inline"> — Right-click any red/amber/blue neighbor to attack, colonize, or march</span>
            </span>
          </div>
          <div className="flex items-center gap-1 border-l border-slate-700 pl-2.5">
            {[0.25, 0.5, 0.75, 0.9].map((r) => (
              <button
                key={r}
                onClick={() => onChangeAttackRatio(r)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums transition ${
                  Math.abs(attackRatio - r) < 0.05
                    ? 'bg-rose-500/30 text-rose-200 border border-rose-400/60'
                    : 'bg-slate-900/80 text-slate-400 hover:text-white'
                }`}
              >
                {Math.round(r * 100)}%
              </button>
            ))}
            <span className="text-[11px] text-amber-300 font-bold ml-1 tabular-nums">
              ({Math.max(0, Math.round(selectedAvail * attackRatio))} troops)
            </span>
          </div>
        </div>
      )}

      {/* Floating Fleet Action Bar when a Sea Zone with a player fleet is selected */}
      {!editorPaintMode && selectedSeaZoneId && player && (() => {
        const occ = (gameState.seaZones ?? {})[selectedSeaZoneId] ?? null;
        if (!occ || occ.ownerId !== player.id || occ.ships <= 0) return null;
        return (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 glass-panel rounded-2xl px-3.5 py-2 flex flex-wrap items-center gap-2.5 border-sky-400/50 max-w-[92vw]">
            <Anchor className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs text-sky-100">
              <strong>{WORLD_MAP.seaZoneById[selectedSeaZoneId]?.name}</strong> · ⚓{occ.ships} Ships · ⚔{occ.embarkedTroops}/{occ.ships * SHIP_TRANSPORT_CAPACITY} Embarked
              <span className="text-slate-400 hidden md:inline"> — Right-click cyan sea zone to sail/attack, or coast to land</span>
            </span>
          </div>
        );
      })()}

      {/* Sea Zone Hover Tooltip */}
      {!hoveredStatic && hoveredSeaZoneId && WORLD_MAP.seaZoneById[hoveredSeaZoneId] && (() => {
        const sz = WORLD_MAP.seaZoneById[hoveredSeaZoneId];
        const occ = (gameState.seaZones ?? {})[hoveredSeaZoneId] ?? null;
        const occNation = occ ? gameState.nations[occ.ownerId] : null;
        return (
          <div className="pointer-events-none absolute top-20 right-4 z-20 glass-panel rounded-xl px-3.5 py-2.5 w-64 space-y-1.5 border-sky-400/40">
            <div className="flex items-center gap-2">
              {occNation ? (
                <FlagImage flag={occNation.flag} className="w-8 h-5 rounded object-cover border border-white/20 shrink-0" fallbackColor={occNation.color} />
              ) : (
                <div className="w-8 h-6 rounded bg-sky-500/20 border border-sky-400/40 flex items-center justify-center shrink-0">
                  <Anchor className="w-3.5 h-3.5 text-sky-300" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-sky-100 truncate">{sz.name}</div>
                <div className="text-[10px] text-slate-400">
                  {occNation ? `${occNation.name} Fleet` : 'Unclaimed Open Waters'} · {sz.coastalProvinces.length} coasts
                </div>
              </div>
            </div>
            {occ && occNation && (
              <div className="flex items-center justify-between text-[10px] text-slate-200 tabular-nums pt-1 border-t border-slate-700/60">
                <span className="truncate">{occNation.name}</span>
                <span className="text-sky-300 ml-2">
                  ⚓{occ.ships}
                  {occ.embarkedTroops > 0 ? ` · ⚔${occ.embarkedTroops}` : ''}
                </span>
              </div>
            )}
            <div className="text-[10px] text-cyan-300">
              {selectedSeaZoneId && getSeaZoneNeighbors(selectedSeaZoneId).includes(hoveredSeaZoneId)
                ? occ && occ.ownerId !== player?.id
                  ? 'Right-click to attack fleet here'
                  : 'Right-click to sail fleet here'
                : activeSourceId && WORLD_MAP.byId[activeSourceId]?.adjacentSeaZones.includes(hoveredSeaZoneId)
                  ? 'Click to manage ships · Right-click to embark'
                  : 'Click to open fleet command & shipyard'}
            </div>
          </div>
        );
      })()}

      {/* Hover Tooltip */}
      {hoveredStatic && hoveredState && (
        <div className="pointer-events-none absolute top-20 right-4 z-20 glass-panel rounded-xl px-3.5 py-2.5 w-64 space-y-1.5">
          <div className="flex items-center gap-2">
            {hoveredOwner ? (
              <FlagImage
                flag={hoveredOwner.flag}
                alt={hoveredOwner.name}
                className="w-8 h-5 rounded object-cover border border-white/20"
                fallbackColor={hoveredOwner.color}
              />
            ) : (
              <div className="w-8 h-5 rounded bg-slate-800 border border-slate-600 flex items-center justify-center shrink-0">
                <Compass className="w-3.5 h-3.5 text-amber-300" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{hoveredStatic.name}</div>
              <div className="text-[11px] text-slate-300 truncate">
                {hoveredOwner ? `${hoveredOwner.name} · ${hoveredStatic.countryName}` : `Unclaimed Land · ${hoveredStatic.countryName}`}
              </div>
            </div>
          </div>
          {hoveredTerrain && (
            <div className="flex items-center justify-between text-[10px] px-2 py-0.5 rounded bg-slate-900/80 border border-slate-700/70">
              <span className="flex items-center gap-1.5 text-slate-200">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hoveredTerrain.color }} />
                {hoveredTerrain.label}
              </span>
              <span className="text-amber-300">{hoveredTerrain.bonusText}</span>
            </div>
          )}
          {hoveredOverlord && (
            <div className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-cyan-200">
              Vassal of {hoveredOverlord.name}
            </div>
          )}
          {activeSourceId && activeNeighbors.has(hoveredStatic.id) && (
            <div
              className={`text-[10px] font-semibold ${
                !hoveredOwner ? 'text-amber-300' : hoveredOwner.id === player?.id ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              {!hoveredOwner
                ? `${isSeaCrossing(activeSourceId, hoveredStatic.id) ? '⚓ Sea Frontier: ' : '⚑ Frontier: '}Right-click to colonize`
                : `${isSeaCrossing(activeSourceId, hoveredStatic.id) ? '⚓ Sea Invasion: ' : '⚔ Bordering: '}Right-click to ${hoveredOwner.id === player?.id ? 'reinforce' : 'attack'}`}
            </div>
          )}
          {hoveredState.stationedArmies && Object.keys(hoveredState.stationedArmies).length > 0 && (
            <div className="space-y-0.5 px-2 py-1 rounded bg-teal-950/60 border border-teal-400/35 text-[10px] text-teal-200">
              {Object.entries(hoveredState.stationedArmies).map(([nid, amt]) => (
                <div key={nid} className="flex justify-between tabular-nums">
                  <span>🚩 {gameState.nations[nid]?.name ?? nid}</span>
                  <span>{amt}</span>
                </div>
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-1 pt-1 border-t border-slate-700/60 text-[10px] text-slate-300 tabular-nums">
            <div>{hoveredOwner ? `Troops: ${hoveredState.troops}` : 'Unclaimed'}</div>
            <div>Econ: {hoveredState.economy}</div>
            <div>{hoveredOwner ? `Fort: Lv.${hoveredState.fortLevel}` : '0 Troops'}</div>
          </div>
          {((hoveredState.airbaseLevel ?? 0) > 0 || (hoveredState.aircraft ?? 0) > 0) && (
            <div className="flex items-center justify-between text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-400/35 text-cyan-200 tabular-nums">
              <span>Airbase Lv.{hoveredState.airbaseLevel ?? 0}</span>
              <span>✈ {hoveredState.aircraft ?? 0} sq</span>
            </div>
          )}
        </div>
      )}

      {/* Map Mode Switcher + Terrain Legend + Zoom Controls */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-col gap-2">
        {mapMode === 'terrain' && (
          <div className="glass-panel rounded-xl px-3 py-2 flex flex-wrap gap-2.5 max-w-md">
            {Object.values(TERRAIN_DEFS).map((td) => (
              <div key={td.id} className="flex items-center gap-1.5 text-[10px] text-slate-200">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: td.color }} />
                <span>{td.label}</span>
              </div>
            ))}
          </div>
        )}

        <div className="glass-panel rounded-xl p-1 flex items-center gap-1">
          {[
            { id: 'political' as MapMode, label: 'Political', icon: Globe },
            { id: 'diplomatic' as MapMode, label: 'Vassals', icon: Shield },
            { id: 'military' as MapMode, label: 'Military', icon: Swords },
            { id: 'economy' as MapMode, label: 'Economy', icon: Coins },
            { id: 'terrain' as MapMode, label: 'Terrain', icon: Mountain },
            { id: 'supply' as MapMode, label: 'Supply', icon: Truck },
            { id: 'unrest' as MapMode, label: 'Unrest', icon: Flame },
          ].map((m) => {
            const Icon = m.icon;
            const active = mapMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onChangeMapMode(m.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <div className="glass-panel rounded-xl p-1 flex items-center gap-1">
            <button
              onClick={() => setZoom((z) => Math.min(12, z * 1.25))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              title="Zoom In"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(0.85, z * 0.8))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              title="Zoom Out"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              onClick={resetCamera}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
              title="Reset Map Camera"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
          <span className="text-[11px] text-slate-300 glass-subtle px-2.5 py-1 rounded-lg tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <MapSettingsPopover settings={displaySettings} onChange={onChangeDisplaySettings} />
        </div>
      </div>
    </div>
  );
};
