import React, { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Flag,
  HeartHandshake,
  PlusCircle,
  ShieldAlert,
  Sparkles,
  Swords,
  Unlock,
  X,
} from 'lucide-react';
import type { FlagSpec, GameState, GovernmentId, VassalStance } from '../types/game';
import { GOVERNMENTS, NATION_COLOR_PALETTE } from '../data/governments';
import { WORLD_MAP } from '../data/worldMap';
import { CURATED_FLAG_MAP } from '../data/curatedFlags';
import { DEFAULT_CUSTOM_FLAG } from '../services/flagService';
import { getNationEconomy, getNationTerritories, getVassalsOf } from '../engine/selectors';
import { FlagImage } from './FlagImage';
import { FlagPickerModal } from './FlagPickerModal';

interface VassalManagerModalProps {
  gameState: GameState;
  initialShowCreate?: boolean;
  preselectedTerritoryId?: string | null;
  onCustomizeVassal: (vassalId: string) => void;
  onSetTribute: (vassalId: string, rate: number) => void;
  onSetStance: (vassalId: string, stance: VassalStance) => void;
  onPlacate: (vassalId: string) => void;
  onSubsidize: (vassalId: string) => void;
  onAnnex: (vassalId: string) => void;
  onLiberate: (vassalId: string) => void;
  onReleaseVassal: (
    territoryIds: string[],
    opts: {
      name: string;
      color: string;
      flag: FlagSpec;
      government: GovernmentId;
      syncColorWithOverlord: boolean;
      tributeRate: number;
    }
  ) => void;
  onClose: () => void;
}

export const VassalManagerModal: React.FC<VassalManagerModalProps> = ({
  gameState,
  initialShowCreate = false,
  preselectedTerritoryId = null,
  onCustomizeVassal,
  onSetTribute,
  onSetStance,
  onPlacate,
  onSubsidize,
  onAnnex,
  onLiberate,
  onReleaseVassal,
  onClose,
}) => {
  const player = gameState.nations[gameState.playerNationId];
  const vassals = getVassalsOf(gameState, player.id);
  const ownedTerritories = getNationTerritories(gameState, player.id).filter((t) => t.id !== player.capitalId);

  const preStat = preselectedTerritoryId ? WORLD_MAP.byId[preselectedTerritoryId] : undefined;
  const preFlagMeta = preStat?.regionFlagId ? CURATED_FLAG_MAP[preStat.regionFlagId] : undefined;

  const [tab, setTab] = useState<'court' | 'release'>(initialShowCreate ? 'release' : 'court');
  const [pickedTerritories, setPickedTerritories] = useState<string[]>(() =>
    preselectedTerritoryId && preselectedTerritoryId !== player.capitalId ? [preselectedTerritoryId] : []
  );
  const [newName, setNewName] = useState(() => preStat?.name ?? 'Imperial March');
  const [newColor, setNewColor] = useState(NATION_COLOR_PALETTE[5]);
  const [newGov, setNewGov] = useState<GovernmentId>('grand_duchy');
  const [syncColor, setSyncColor] = useState(true);
  const [tributeRate, setTributeRate] = useState(0.25);
  const [newFlag, setNewFlag] = useState<FlagSpec>(() =>
    preFlagMeta
      ? { kind: 'niemela', id: preFlagMeta.id, name: preFlagMeta.name, rev: preFlagMeta.rev }
      : {
          kind: 'custom',
          config: DEFAULT_CUSTOM_FLAG,
          name: 'Vassal Banner',
        }
  );
  const [showFlagPicker, setShowFlagPicker] = useState(false);

  const toggleTerritory = (tid: string) => {
    setPickedTerritories((prev) => {
      const next = prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid];
      if (next.length === 1) {
        const st = WORLD_MAP.byId[next[0]];
        if (st) {
          setNewName(st.name);
          const fm = st.regionFlagId ? CURATED_FLAG_MAP[st.regionFlagId] : undefined;
          if (fm) {
            setNewFlag({ kind: 'niemela', id: fm.id, name: fm.name, rev: fm.rev });
          }
        }
      }
      return next;
    });
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="glass-panel w-full max-w-4xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-amber-100">Imperial Vassal Court</h2>
                <p className="text-xs text-slate-400">
                  Manage subjects, customize their flags &amp; colors, adjust tribute, or carve out brand-new custom vassals.
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 px-5 pt-3 border-b border-slate-800 bg-slate-900/40">
            <button
              onClick={() => setTab('court')}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition ${
                tab === 'court'
                  ? 'border-amber-400 text-amber-200 bg-slate-800/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Active Vassals ({vassals.length})
            </button>
            <button
              onClick={() => setTab('release')}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition ${
                tab === 'release'
                  ? 'border-amber-400 text-amber-200 bg-slate-800/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              Create &amp; Release Custom Vassal
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {tab === 'court' && (
              <div className="space-y-3">
                {vassals.length === 0 ? (
                  <div className="text-center py-12 space-y-3">
                    <p className="text-sm text-slate-400">
                      You have no vassal states yet. Subjugate enemies in war, demand vassalization diplomatically, or release provinces as a custom vassal!
                    </p>
                    <button
                      onClick={() => setTab('release')}
                      disabled={ownedTerritories.length === 0}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm disabled:opacity-40"
                    >
                      Release Custom Vassal
                    </button>
                  </div>
                ) : (
                  vassals.map((v) => {
                    const econ = getNationEconomy(gameState, v.id);
                    const gov = GOVERNMENTS[v.government];
                    return (
                      <div key={v.id} className="glass-subtle rounded-xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <FlagImage
                              flag={v.flag}
                              alt={v.name}
                              className="w-12 h-8 rounded object-cover border border-white/25"
                              fallbackColor={v.color}
                            />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-100">{v.name}</span>
                                <span
                                  className="w-3 h-3 rounded-full border border-white/30"
                                  style={{ backgroundColor: v.color }}
                                />
                              </div>
                              <div className="text-xs text-slate-400">
                                {gov.name} · {econ.territoryCount} territories · {econ.totalTroops} troops
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => onCustomizeVassal(v.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              Customize Flag &amp; Color
                            </button>
                          </div>
                        </div>

                        {/* Loyalty Bar + Controls */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center pt-2 border-t border-slate-800">
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-slate-400">Subject Loyalty</span>
                              <span
                                className={`font-bold tabular-nums ${
                                  v.loyalty >= 65
                                    ? 'text-emerald-400'
                                    : v.loyalty >= 35
                                      ? 'text-amber-300'
                                      : 'text-rose-400'
                                }`}
                              >
                                {v.loyalty}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  v.loyalty >= 65
                                    ? 'bg-emerald-500'
                                    : v.loyalty >= 35
                                      ? 'bg-amber-400'
                                      : 'bg-rose-500'
                                }`}
                                style={{ width: `${v.loyalty}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-400 mr-1">Tribute:</span>
                            {[
                              { label: '10%', rate: 0.1 },
                              { label: '25%', rate: 0.25 },
                              { label: '45%', rate: 0.45 },
                            ].map((opt) => (
                              <button
                                key={opt.label}
                                onClick={() => onSetTribute(v.id, opt.rate)}
                                className={`px-2 py-1 rounded text-xs font-medium ${
                                  Math.abs(v.tributeRate - opt.rate) < 0.03
                                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                                    : 'bg-slate-800 text-slate-400 hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-400 mr-1">Stance:</span>
                            {(['supportive', 'aggressive', 'defensive'] as VassalStance[]).map((st) => (
                              <button
                                key={st}
                                onClick={() => onSetStance(v.id, st)}
                                className={`px-2 py-1 rounded text-xs capitalize ${
                                  v.vassalStance === st
                                    ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                                    : 'bg-slate-800 text-slate-400 hover:text-white'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            disabled={player.treasury < 75}
                            onClick={() => onPlacate(v.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 disabled:opacity-40"
                          >
                            <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />
                            Placate (-75g, +20 Loyalty)
                          </button>
                          <button
                            disabled={player.treasury < 100}
                            onClick={() => onSubsidize(v.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 disabled:opacity-40"
                          >
                            <Coins className="w-3.5 h-3.5 text-amber-400" />
                            Subsidize (-100g)
                          </button>
                          <button
                            disabled={v.loyalty < 80}
                            onClick={() => onAnnex(v.id)}
                            title="Requires 80% loyalty"
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-xs text-indigo-200 disabled:opacity-40"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            Annex (80%+ Loyalty)
                          </button>
                          <button
                            onClick={() => onLiberate(v.id)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-200 ml-auto"
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            Grant Independence
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'release' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-6 space-y-3">
                  <div className="text-xs font-semibold text-slate-300">
                    1. Select Non-Capital Provinces to Cede ({pickedTerritories.length} selected)
                  </div>
                  {ownedTerritories.length === 0 ? (
                    <div className="glass-subtle rounded-xl p-4 text-xs text-amber-300 flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      You need at least 2 territories (1 non-capital province) to release a new vassal.
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                      {ownedTerritories.map((t) => {
                        const stat = WORLD_MAP.byId[t.id];
                        const checked = pickedTerritories.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            onClick={() => toggleTerritory(t.id)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs transition ${
                              checked
                                ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <span className="font-medium">{stat?.name ?? t.id}</span>
                            <span className="text-slate-400 tabular-nums">
                              {t.troops} troops · Econ {t.economy}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="md:col-span-6 space-y-3 glass-subtle rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-300">2. Design Custom Vassal Identity</div>

                  <div className="flex items-center gap-3">
                    <div className="w-24 aspect-[3/2] rounded-lg overflow-hidden border border-amber-400/40 bg-slate-950 shrink-0">
                      <FlagImage flag={newFlag} alt={newName} className="w-full h-full object-contain" />
                    </div>
                    <button
                      onClick={() => setShowFlagPicker(true)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-semibold"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Pick Flag (niemela / Designer)
                    </button>
                  </div>

                  <div>
                    <label className="text-xs text-slate-400">Vassal Name</label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="mt-1 w-full px-3 py-1.5 text-sm rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-slate-400">Government</label>
                      <select
                        value={newGov}
                        onChange={(e) => setNewGov(e.target.value as GovernmentId)}
                        className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                      >
                        {Object.values(GOVERNMENTS).map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Tribute Rate</label>
                      <select
                        value={tributeRate}
                        onChange={(e) => setTributeRate(parseFloat(e.target.value))}
                        className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
                      >
                        <option value={0.1}>10% (High Loyalty)</option>
                        <option value={0.25}>25% (Balanced)</option>
                        <option value={0.45}>45% (Heavy Extraction)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs text-slate-400">Map Color</label>
                      <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={syncColor}
                          onChange={(e) => setSyncColor(e.target.checked)}
                          className="accent-amber-400"
                        />
                        Auto-tint to my color
                      </label>
                    </div>
                    {!syncColor && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {NATION_COLOR_PALETTE.slice(0, 10).map((hex) => (
                          <button
                            key={hex}
                            onClick={() => setNewColor(hex)}
                            className={`w-5 h-5 rounded border ${newColor === hex ? 'border-white scale-110' : 'border-white/20'}`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                        <input
                          type="color"
                          value={newColor}
                          onChange={(e) => setNewColor(e.target.value)}
                          className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    disabled={pickedTerritories.length === 0 || !newName.trim()}
                    onClick={() => {
                      onReleaseVassal(pickedTerritories, {
                        name: newName.trim(),
                        color: newColor,
                        flag: newFlag,
                        government: newGov,
                        syncColorWithOverlord: syncColor,
                        tributeRate,
                      });
                      setPickedTerritories([]);
                      setTab('court');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-40 transition"
                  >
                    <Check className="w-4 h-4" />
                    Establish Custom Vassal
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showFlagPicker && (
        <FlagPickerModal
          initialFlag={newFlag}
          onSelect={(f) => {
            setNewFlag(f);
            setShowFlagPicker(false);
          }}
          onClose={() => setShowFlagPicker(false)}
        />
      )}
    </>
  );
};
