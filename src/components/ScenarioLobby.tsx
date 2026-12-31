import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Eye,
  Globe,
  Paintbrush,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { DifficultyLevel, GameState, NationCustomizationPatch, ScenarioDef } from '../types/game';
import { SCENARIOS, instantiateScenario } from '../data/scenarios';
import { GOVERNMENTS } from '../data/governments';
import { MAP_HEIGHT, MAP_WIDTH, WORLD_MAP } from '../data/worldMap';
import { getNationEconomy, getVassalsOf, countUnclaimedTerritories } from '../engine/selectors';
import { FlagImage } from './FlagImage';
import { CountryCustomizerModal } from './CountryCustomizerModal';

interface ScenarioPreviewCanvasProps {
  previewState: GameState;
  previewBorderPath: string;
  activePlayerId: string;
  onPickNation: (nationId: string) => void;
}

const ScenarioPreviewCanvas: React.FC<ScenarioPreviewCanvasProps> = ({
  previewState,
  previewBorderPath,
  activePlayerId,
  onPickNation,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = MAP_WIDTH;
    off.height = MAP_HEIGHT;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < WORLD_MAP.territories.length; i++) {
      const t = WORLD_MAP.territories[i];
      if (!t.path2d) continue;
      const idx = i + 1;
      ctx.fillStyle = `rgb(${(idx >> 16) & 255},${(idx >> 8) & 255},${idx & 255})`;
      ctx.fill(t.path2d);
    }
    hitRef.current = off;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 960;
    const h = 528;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const s = Math.min(w / MAP_WIDTH, h / MAP_HEIGHT);

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.8);
    grad.addColorStop(0, '#0c5c99');
    grad.addColorStop(1, '#073c68');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.scale(s, s);

    for (const t of WORLD_MAP.territories) {
      if (!t.path2d) continue;
      const ownerId = previewState.territories[t.id]?.ownerId;
      const owner = ownerId ? previewState.nations[ownerId] : null;
      const selected = owner?.id === activePlayerId;
      ctx.globalAlpha = !owner ? 0.78 : selected ? 1.0 : 0.86;
      ctx.fillStyle = owner?.color ?? '#3a4659';
      ctx.fill(t.path2d);

      // Always-visible province border
      ctx.globalAlpha = 1;
      ctx.strokeStyle = selected
        ? 'rgba(254, 240, 138, 0.85)'
        : !owner
          ? 'rgba(10, 18, 34, 0.55)'
          : 'rgba(10, 18, 34, 0.72)';
      ctx.lineWidth = (selected ? 1.1 : 0.65) / s;
      ctx.stroke(t.path2d);
    }

    if (previewBorderPath) {
      const borderP2D = new Path2D(previewBorderPath);
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.65 / s;
      ctx.stroke(borderP2D);
    }

    ctx.restore();
  }, [previewState, previewBorderPath, activePlayerId]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const hit = hitRef.current;
    if (!canvas || !hit) return;
    const rect = canvas.getBoundingClientRect();
    const mx = Math.floor(((e.clientX - rect.left) / rect.width) * MAP_WIDTH);
    const my = Math.floor(((e.clientY - rect.top) / rect.height) * MAP_HEIGHT);
    if (mx < 0 || my < 0 || mx >= MAP_WIDTH || my >= MAP_HEIGHT) return;
    const ctx = hit.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const px = ctx.getImageData(mx, my, 1, 1).data;
    if (px[3] < 128) return;
    const idx = ((px[0] << 16) | (px[1] << 8) | px[2]) - 1;
    const t = WORLD_MAP.territories[idx];
    if (!t) return;
    const ownerId = previewState.territories[t.id]?.ownerId;
    if (ownerId) onPickNation(ownerId);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      className="w-full h-56 rounded-xl cursor-pointer block"
    />
  );
};

interface ScenarioLobbyProps {
  hasSavedGame: boolean;
  onContinueSaved: () => void;
  onOpenLoadModal: () => void;
  onStartScenario: (
    scenario: ScenarioDef,
    playerNationId: string,
    overrides: Record<string, NationCustomizationPatch>,
    difficulty: DifficultyLevel,
    openEditorImmediately?: boolean,
    unclaimedRest?: boolean,
    observerMode?: boolean
  ) => void;
}

export const ScenarioLobby: React.FC<ScenarioLobbyProps> = ({
  hasSavedGame,
  onContinueSaved,
  onOpenLoadModal,
  onStartScenario,
}) => {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('ww1-1914');
  const [selectedNationId, setSelectedNationId] = useState<string>('GER');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('balanced');
  const [unclaimedRest, setUnclaimedRest] = useState<boolean>(
    Boolean(SCENARIOS.find((s) => s.id === 'ww1-1914')?.defaultUnclaimedRest)
  );
  const [nationSearch, setNationSearch] = useState('');
  const [customOverrides, setCustomOverrides] = useState<Record<string, NationCustomizationPatch>>({});
  const [editingCustom, setEditingCustom] = useState(false);

  const scenario = useMemo(
    () => SCENARIOS.find((s) => s.id === selectedScenarioId) ?? SCENARIOS[0],
    [selectedScenarioId]
  );

  const fullWorldState = useMemo(() => {
    if (scenario.isShattered) return null;
    return instantiateScenario(scenario, selectedNationId, undefined, difficulty, {
      unclaimedRest: true,
    });
  }, [scenario, selectedNationId, difficulty]);

  const hasUnassignedFrontiers = useMemo(
    () => (fullWorldState ? countUnclaimedTerritories(fullWorldState) > 0 : false),
    [fullWorldState]
  );

  // Build live preview state for map & accurate nation list
  const previewState = useMemo(() => {
    return instantiateScenario(scenario, selectedNationId, customOverrides, difficulty, {
      unclaimedRest,
    });
  }, [scenario, selectedNationId, customOverrides, difficulty, unclaimedRest]);

  const previewBorderPath = useMemo(() => {
    const ownerMap: Record<string, string | null> = {};
    for (const [tid, ts] of Object.entries(previewState.territories)) {
      ownerMap[tid] = ts.ownerId;
    }
    return WORLD_MAP.buildNationBorderPath(ownerMap);
  }, [previewState.territories]);

  const unclaimedCount = useMemo(() => countUnclaimedTerritories(previewState), [previewState]);

  const activePlayerNation = previewState.nations[previewState.playerNationId];

  const handleSelectScenario = (sc: ScenarioDef) => {
    setSelectedScenarioId(sc.id);
    const defaultPick = sc.featuredNationIds[0] ?? 'US';
    setSelectedNationId(defaultPick);
    setUnclaimedRest(Boolean(sc.defaultUnclaimedRest));
    setCustomOverrides({});
    setNationSearch('');
  };

  const nationList = useMemo(() => {
    const q = nationSearch.trim().toLowerCase();
    const featuredSet = new Set(scenario.featuredNationIds);
    const all = Object.values(previewState.nations);
    const filtered = q
      ? all.filter((n) => n.name.toLowerCase().includes(q))
      : all;

    return filtered.sort((a, b) => {
      const fa = featuredSet.has(a.id) ? 0 : 1;
      const fb = featuredSet.has(b.id) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      const ta = getNationEconomy(previewState, a.id).territoryCount;
      const tb = getNationEconomy(previewState, b.id).territoryCount;
      if (tb !== ta) return tb - ta;
      return a.name.localeCompare(b.name);
    });
  }, [previewState, scenario.featuredNationIds, nationSearch]);

  const selectedEcon = getNationEconomy(previewState, activePlayerNation.id);
  const selectedVassals = getVassalsOf(previewState, activePlayerNation.id);

  return (
    <div className="h-screen w-screen bg-[#070e1b] text-slate-100 flex flex-col overflow-y-auto">
      {/* Top Hero Header */}
      <div className="border-b border-amber-500/20 bg-slate-950/75 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <Crown className="w-6 h-6 text-slate-950" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-wider text-amber-100">
              SOVEREIGN
            </h1>
            <p className="text-xs text-slate-400">
              Grand Geo-Strategy · 23,600+ <span className="text-amber-300">niemela/flags</span> · Custom Nations &amp; Vassals
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasSavedGame && (
            <button
              onClick={onOpenLoadModal || onContinueSaved}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Load Campaign
            </button>
          )}
          <button
            onClick={() =>
              onStartScenario(scenario, activePlayerNation.id, customOverrides, difficulty, false, unclaimedRest, true)
            }
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-semibold transition"
          >
            <Eye className="w-3.5 h-3.5" />
            Watch as Observer
          </button>
          <button
            onClick={() =>
              onStartScenario(scenario, activePlayerNation.id, customOverrides, difficulty, true, unclaimedRest)
            }
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <Paintbrush className="w-3.5 h-3.5 text-amber-400" />
            Sandbox Map Editor
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Column 1: Premade Scenarios */}
        <div className="lg:col-span-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" />
            1. Choose Premade Scenario
          </div>

          <div className="space-y-2.5">
            {SCENARIOS.map((sc) => {
              const active = sc.id === scenario.id;
              return (
                <button
                  key={sc.id}
                  onClick={() => handleSelectScenario(sc)}
                  className={`w-full p-3.5 rounded-2xl border text-left transition ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-amber-100">{sc.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {sc.defaultUnclaimedRest && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-200 font-medium">
                          Unclaimed Frontier
                        </span>
                      )}
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-950/80 border border-slate-700 text-amber-300">
                        {sc.era}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{sc.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 2: Interactive Preview Map & Playable Countries */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300/90 flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5" />
              2. Pick Any Nation on the Map
            </span>
            {!scenario.isShattered && hasUnassignedFrontiers ? (
              <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-700/80 rounded-lg p-0.5 normal-case tracking-normal">
                <button
                  onClick={() => setUnclaimedRest(false)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                    !unclaimedRest
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Fill Countries
                </button>
                <button
                  onClick={() => setUnclaimedRest(true)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
                    unclaimedRest
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Unclaimed Land
                </button>
              </div>
            ) : (
              <span className="text-[11px] font-normal text-emerald-300/90 normal-case tracking-normal">
                Full World · {Object.keys(previewState.nations).length} Nations
              </span>
            )}
          </div>

          {/* Interactive Canvas Map Preview */}
          <div className="glass-panel rounded-2xl p-2 bg-[#073c68] overflow-hidden space-y-1.5">
            <ScenarioPreviewCanvas
              previewState={previewState}
              previewBorderPath={previewBorderPath}
              activePlayerId={activePlayerNation.id}
              onPickNation={setSelectedNationId}
            />
            {unclaimedCount > 0 && (
              <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-950/75 text-[11px] text-slate-300 tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#3a4659] border border-slate-500 inline-block" />
                  {Object.keys(previewState.nations).length} nations ·{' '}
                  <strong className="text-amber-300">{unclaimedCount}</strong> unclaimed provinces
                </span>
                <span className="text-[10px] text-slate-400">Colonizable frontier</span>
              </div>
            )}
          </div>

          {/* Country Search List */}
          <div className="glass-panel rounded-2xl p-3 flex-1 flex flex-col min-h-[230px]">
            <div className="relative mb-2.5">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={nationSearch}
                onChange={(e) => setNationSearch(e.target.value)}
                placeholder="Search any country or vassal in scenario..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex-1 max-h-60 overflow-y-auto space-y-1 pr-1">
              {nationList.slice(0, 200).map((n) => {
                const active = n.id === activePlayerNation.id;
                const terrCount = getNationEconomy(previewState, n.id).territoryCount;
                return (
                  <button
                    key={n.id}
                    onClick={() => setSelectedNationId(n.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl border text-left transition ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FlagImage
                        flag={n.flag}
                        alt={n.name}
                        className="w-8 h-5 rounded object-cover border border-white/20 shrink-0"
                        fallbackColor={n.color}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{n.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {n.overlordId
                            ? `Vassal of ${previewState.nations[n.overlordId]?.name}`
                            : GOVERNMENTS[n.government].name}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 tabular-nums shrink-0">{terrCount} prov</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 3: Selected Country Card, Customize & Launch */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            3. Customize &amp; Launch
          </div>

          <div className="glass-panel rounded-2xl p-4 space-y-4 flex-1 flex flex-col justify-between">
            <div className="space-y-3.5">
              <div className="w-full aspect-[3/2] rounded-xl overflow-hidden border-2 border-amber-500/35 bg-slate-950 shadow-xl">
                <FlagImage
                  flag={activePlayerNation.flag}
                  alt={activePlayerNation.name}
                  className="w-full h-full object-contain"
                  fallbackColor={activePlayerNation.color}
                />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: activePlayerNation.color }}
                  />
                  <h2 className="font-display text-lg font-bold text-amber-100 truncate">
                    {activePlayerNation.name}
                  </h2>
                </div>
                <p className="text-xs italic text-slate-400 mt-0.5">“{activePlayerNation.motto}”</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs glass-subtle rounded-xl p-2.5 tabular-nums">
                <div>
                  <div className="text-[10px] text-slate-400">Territories</div>
                  <div className="font-bold text-white">{selectedEcon.territoryCount}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Starting Troops</div>
                  <div className="font-bold text-sky-300">{selectedEcon.totalTroops}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Treasury</div>
                  <div className="font-bold text-amber-300">{activePlayerNation.treasury}g</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Vassals</div>
                  <div className="font-bold text-cyan-300">{selectedVassals.length}</div>
                </div>
              </div>

              {selectedVassals.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-cyan-300">Starting Vassals:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedVassals.map((v) => (
                      <span
                        key={v.id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-[10px] text-cyan-200"
                      >
                        <FlagImage flag={v.flag} className="w-3.5 h-2.5 rounded-sm object-cover" />
                        {v.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => setEditingCustom(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold transition"
              >
                <Sparkles className="w-4 h-4" />
                Customize Flag, Color &amp; Traits
              </button>

              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">Campaign Difficulty</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['relaxed', 'balanced', 'hard'] as DifficultyLevel[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDifficulty(d)}
                      className={`py-1.5 rounded-lg text-xs font-medium capitalize border ${
                        difficulty === d
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={() =>
                onStartScenario(scenario, activePlayerNation.id, customOverrides, difficulty, false, unclaimedRest)
              }
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-amber-500/25 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch Campaign
            </button>
          </div>
        </div>
      </div>

      {editingCustom && (
        <CountryCustomizerModal
          nation={activePlayerNation}
          overlordName={
            activePlayerNation.overlordId ? previewState.nations[activePlayerNation.overlordId]?.name : undefined
          }
          onSave={(patch) =>
            setCustomOverrides((prev) => ({
              ...prev,
              [activePlayerNation.id]: {
                ...(prev[activePlayerNation.id] ?? {}),
                ...patch,
              },
            }))
          }
          onClose={() => setEditingCustom(false)}
        />
      )}
    </div>
  );
};
