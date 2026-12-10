import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Crown, Search, X } from 'lucide-react';
import type { GameState } from '../types/game';
import { GOVERNMENTS } from '../data/governments';
import { buildOwnershipIndex } from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface SwitchNationModalProps {
  gameState: GameState;
  allowEmptyNations?: boolean;
  onSelectNation: (nationId: string) => void;
  onClose: () => void;
}

export const SwitchNationModal: React.FC<SwitchNationModalProps> = ({
  gameState,
  allowEmptyNations = false,
  onSelectNation,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'independent' | 'vassals'>('all');

  const ownershipIndex = useMemo(() => buildOwnershipIndex(gameState), [gameState]);

  const nationList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const items = Object.values(gameState.nations)
      .filter((n) => {
        if (n.isEliminated && !allowEmptyNations) return false;
        const ownedCount = ownershipIndex.get(n.id)?.length ?? 0;
        if (!allowEmptyNations && ownedCount === 0) return false;
        if (filter === 'independent' && n.overlordId) return false;
        if (filter === 'vassals' && !n.overlordId) return false;
        if (q && !n.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((n) => {
        const owned = ownershipIndex.get(n.id) ?? [];
        const troops = owned.reduce((acc, t) => acc + t.troops, 0);
        return { nation: n, provinceCount: owned.length, troops };
      });

    items.sort((a, b) => {
      if (a.nation.id === gameState.playerNationId) return -1;
      if (b.nation.id === gameState.playerNationId) return 1;
      if (b.provinceCount !== a.provinceCount) return b.provinceCount - a.provinceCount;
      return a.nation.name.localeCompare(b.nation.name);
    });

    return items;
  }, [gameState, ownershipIndex, search, filter, allowEmptyNations]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-lg rounded-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/75 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-base font-bold text-amber-100">Switch Player Country</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 border-b border-slate-800/80">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any country, empire, or vassal..."
              autoFocus
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-950/85 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Realms' },
                { id: 'independent', label: 'Independent' },
                { id: 'vassals', label: 'Vassals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition ${
                  filter === tab.id
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <span className="ml-auto text-[11px] text-slate-400 tabular-nums">
              {nationList.length} nations
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {nationList.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-8">
              No matching nations found.
            </div>
          ) : (
            nationList.map(({ nation, provinceCount, troops }) => {
              const isCurrent = nation.id === gameState.playerNationId;
              return (
                <button
                  key={nation.id}
                  onClick={() => onSelectNation(nation.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition ${
                    isCurrent
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FlagImage
                      flag={nation.flag}
                      alt={nation.name}
                      className="w-10 h-6 rounded object-cover border border-white/20 shrink-0"
                      fallbackColor={nation.color}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: nation.color }}
                        />
                        <span className="text-xs font-bold truncate">{nation.name}</span>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-200 text-[10px] font-semibold">
                            <Crown className="w-2.5 h-2.5" />
                            Current
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {nation.overlordId
                          ? `Vassal of ${gameState.nations[nation.overlordId]?.name ?? 'Overlord'}`
                          : GOVERNMENTS[nation.government].name}
                      </div>
                    </div>
                  </div>
                  <div className="text-right text-[11px] text-slate-300 tabular-nums shrink-0 ml-2">
                    <div className="font-semibold">{provinceCount} prov</div>
                    <div className="text-[10px] text-slate-400">{troops} troops</div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
