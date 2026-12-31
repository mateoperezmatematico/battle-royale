import React, { useMemo, useState } from 'react';
import { Check, Crown, Handshake, Scale, Search, X } from 'lucide-react';
import type { GameState, PeaceConferenceTerms } from '../types/game';
import { WORLD_MAP } from '../data/worldMap';
import {
  getNationTerritories,
  getPeaceConferenceBudget,
  getProvinceWarScoreCost,
} from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface PeaceTreatyModalProps {
  gameState: GameState;
  targetNationId: string;
  onProposeConference: (terms: PeaceConferenceTerms) => void;
  onClose: () => void;
}

export const PeaceTreatyModal: React.FC<PeaceTreatyModalProps> = ({
  gameState,
  targetNationId,
  onProposeConference,
  onClose,
}) => {
  const player = gameState.nations[gameState.playerNationId];
  const target = gameState.nations[targetNationId];

  const [annexIds, setAnnexIds] = useState<string[]>([]);
  const [puppetMode, setPuppetMode] = useState(false);
  const [puppetName, setPuppetName] = useState('');
  const [liberateIds, setLiberateIds] = useState<string[]>([]);
  const [demandReparations, setDemandReparations] = useState(false);
  const [immediateGold, setImmediateGold] = useState(0);
  const [forceVassal, setForceVassal] = useState(false);
  const [search, setSearch] = useState('');

  if (!player || !target) return null;

  const { warScore, budget, canWhitePeace } = getPeaceConferenceBudget(gameState, player.id, target.id);
  const enemyProvs = useMemo(
    () =>
      getNationTerritories(gameState, target.id)
        .filter((t) => t.id !== target.capitalId)
        .sort((a, b) => getProvinceWarScoreCost(gameState, b.id) - getProvinceWarScoreCost(gameState, a.id)),
    [gameState, target.id, target.capitalId]
  );

  const filteredProvs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enemyProvs;
    return enemyProvs.filter((p) => (WORLD_MAP.byId[p.id]?.name ?? p.id).toLowerCase().includes(q));
  }, [enemyProvs, search]);

  const liberatableNations = useMemo(() => {
    const coreSet = new Set<string>();
    for (const p of enemyProvs) {
      if (p.coreNationId && p.coreNationId !== target.id && p.coreNationId !== player.id) {
        if (gameState.nations[p.coreNationId]?.isEliminated) coreSet.add(p.coreNationId);
      }
    }
    return Array.from(coreSet).map((id) => gameState.nations[id]).filter(Boolean);
  }, [enemyProvs, gameState.nations, target.id, player.id]);

  const targetTotalCount = getNationTerritories(gameState, target.id).length;
  const provCostSum = annexIds.reduce((acc, id) => {
    const c = getProvinceWarScoreCost(gameState, id);
    return acc + (puppetMode ? Math.round(c * 0.75) : c);
  }, 0);
  const libCost = liberateIds.length * 14;
  const repCost = demandReparations ? 16 : 0;
  const goldCost = Math.ceil(immediateGold / 18);
  const vassalCost = forceVassal ? Math.min(85, 30 + targetTotalCount * 4) : 0;
  const totalCost = provCostSum + libCost + repCost + goldCost + vassalCost;
  const overBudget = totalCost > budget;
  const canSend = totalCost === 0 ? canWhitePeace : !overBudget;

  const toggleAnnex = (id: string) => {
    setAnnexIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleLiberate = (id: string) => {
    setLiberateIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSend = () => {
    const terms: PeaceConferenceTerms = {
      annexTerritoryIds: puppetMode ? [] : annexIds,
      puppetTerritoryIds: puppetMode ? annexIds : [],
      puppetName: puppetMode ? puppetName.trim() || undefined : undefined,
      liberateNationIds: liberateIds,
      demandReparations,
      immediateGold,
      forceVassal,
    };
    onProposeConference(terms);
    onClose();
  };

  const maxGold = Math.min(target.treasury, 360);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-2xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <FlagImage flag={target.flag} alt={target.name} className="w-9 h-6 rounded object-cover" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">
                Peace Conference — {target.name}
              </h2>
              <p className="text-xs text-slate-400">
                Spend Warscore to annex provinces, liberate nations, carve puppets, or demand reparations
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Warscore Bar */}
        <div className="px-5 py-3 bg-slate-950/40 border-b border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-slate-200">
              Warscore:{' '}
              <strong className={warScore >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                {warScore >= 0 ? `+${warScore}` : warScore}
              </strong>
            </span>
            <span className={`font-bold ${overBudget ? 'text-rose-300' : 'text-amber-300'}`}>
              Demands: {totalCost} / {budget} Budget
            </span>
          </div>
          <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${overBudget ? 'bg-rose-500' : 'bg-amber-400'}`}
              style={{ width: `${Math.min(100, Math.round((totalCost / Math.max(1, budget)) * 100))}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Clauses */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={() => setDemandReparations((v) => !v)}
              className={`p-3 rounded-xl border text-left transition ${
                demandReparations ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-100">
                <span className="flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-amber-400" />
                  War Reparations (20% × 10t)
                </span>
                <span className="text-amber-300 tabular-nums">16 WS</span>
              </div>
              <p className="text-[10.5px] text-slate-400 mt-1">Extract 20% of their tax income every turn for 10 turns.</p>
            </button>

            <button
              onClick={() => setForceVassal((v) => !v)}
              className={`p-3 rounded-xl border text-left transition ${
                forceVassal ? 'bg-cyan-500/15 border-cyan-400' : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-100">
                <span className="flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-cyan-400" />
                  Force Vassalization
                </span>
                <span className="text-cyan-300 tabular-nums">{Math.min(85, 30 + targetTotalCount * 4)} WS</span>
              </div>
              <p className="text-[10.5px] text-slate-400 mt-1">Subjugate {target.name} directly as a tributary vassal.</p>
            </button>
          </div>

          {/* Immediate Gold Slider */}
          <div className="glass-subtle rounded-xl p-3 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold text-slate-200">Immediate Gold Indemnity</span>
              <span className="text-amber-300 tabular-nums">
                {immediateGold}g ({goldCost} WS · Max {maxGold}g)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, maxGold)}
              step={20}
              value={Math.min(immediateGold, maxGold)}
              onChange={(e) => setImmediateGold(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          {/* Liberate Eliminated Nations */}
          {liberatableNations.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-emerald-200">Liberate Core Nations (14 WS each)</div>
              <div className="flex flex-wrap gap-1.5">
                {liberatableNations.map((ln) => {
                  const sel = liberateIds.includes(ln.id);
                  return (
                    <button
                      key={ln.id}
                      onClick={() => toggleLiberate(ln.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition ${
                        sel ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100' : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <FlagImage flag={ln.flag} className="w-5 h-3.5 rounded object-cover" />
                      {ln.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Annex / Puppet Provinces */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-200">
                Select Provinces ({annexIds.length} chosen · {provCostSum} WS)
              </div>
              <label className="flex items-center gap-1.5 text-[11px] text-cyan-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={puppetMode}
                  onChange={(e) => setPuppetMode(e.target.checked)}
                  className="accent-cyan-400"
                />
                Carve as Puppet Vassal (25% cheaper)
              </label>
            </div>

            {puppetMode && (
              <input
                value={puppetName}
                onChange={(e) => setPuppetName(e.target.value)}
                placeholder="Custom puppet vassal name (optional)"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-cyan-500/40 text-xs text-slate-100"
              />
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter enemy provinces..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100"
              />
            </div>

            <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
              {filteredProvs.map((p) => {
                const st = WORLD_MAP.byId[p.id];
                const rawCost = getProvinceWarScoreCost(gameState, p.id);
                const cost = puppetMode ? Math.round(rawCost * 0.75) : rawCost;
                const sel = annexIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => toggleAnnex(p.id)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] transition ${
                      sel
                        ? puppetMode
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                          : 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span className="truncate">{st?.name ?? p.id}</span>
                    <span className="text-[10px] font-bold tabular-nums ml-2 shrink-0">{cost} WS</span>
                  </button>
                );
              })}
              {filteredProvs.length === 0 && (
                <div className="text-xs text-slate-500 col-span-2 py-3 text-center">
                  No non-capital provinces available.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-2">
          <button
            disabled={!canWhitePeace}
            onClick={() => {
              onProposeConference({
                annexTerritoryIds: [],
                liberateNationIds: [],
                puppetTerritoryIds: [],
                demandReparations: false,
                immediateGold: 0,
                forceVassal: false,
              });
              onClose();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold disabled:opacity-40"
          >
            <Handshake className="w-3.5 h-3.5" />
            White Peace
          </button>

          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10">
              Cancel
            </button>
            <button
              disabled={!canSend}
              onClick={handleSend}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              {totalCost === 0 ? 'Sign White Peace' : 'Impose Treaty Terms'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
