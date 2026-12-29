import React, { useMemo, useState } from 'react';
import { Crosshair, Handshake, Search, Swords, X } from 'lucide-react';
import type { GameState } from '../types/game';
import { GOVERNMENTS } from '../data/governments';
import { buildOwnershipIndex, hasMilitaryAccess } from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface DiplomacyWarModalProps {
  gameState: GameState;
  onDeclareWar: (targetId: string) => void;
  onOpenPeaceModal: (targetId: string) => void;
  onFocusNation: (nationId: string) => void;
  onClose: () => void;
}

type WarFilter = 'all' | 'war' | 'neutral' | 'allies' | 'vassals';

export const DiplomacyWarModal: React.FC<DiplomacyWarModalProps> = ({
  gameState,
  onDeclareWar,
  onOpenPeaceModal,
  onFocusNation,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<WarFilter>('all');

  const player = gameState.nations[gameState.playerNationId];
  const ownershipIndex = useMemo(() => buildOwnershipIndex(gameState), [gameState]);

  const nationList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const items = Object.values(gameState.nations)
      .filter((n) => {
        if (n.id === player.id || n.isEliminated) return false;
        const ownedCount = ownershipIndex.get(n.id)?.length ?? 0;
        if (ownedCount === 0) return false;

        const atWar = player.atWarWith.includes(n.id);
        const isAlly = player.allies.includes(n.id);
        const isVassal = Boolean(n.overlordId);

        if (filter === 'war' && !atWar) return false;
        if (filter === 'neutral' && (atWar || isAlly || n.overlordId === player.id)) return false;
        if (filter === 'allies' && !isAlly) return false;
        if (filter === 'vassals' && !isVassal) return false;

        if (q) {
          const ovName = n.overlordId ? gameState.nations[n.overlordId]?.name ?? '' : '';
          const match = n.name.toLowerCase().includes(q) || ovName.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .map((n) => {
        const owned = ownershipIndex.get(n.id) ?? [];
        const troops = owned.reduce((acc, t) => acc + t.troops, 0);
        return { nation: n, provinceCount: owned.length, troops };
      });

    items.sort((a, b) => {
      const aWar = player.atWarWith.includes(a.nation.id) ? 1 : 0;
      const bWar = player.atWarWith.includes(b.nation.id) ? 1 : 0;
      if (aWar !== bWar) return bWar - aWar;
      if (b.provinceCount !== a.provinceCount) return b.provinceCount - a.provinceCount;
      return a.nation.name.localeCompare(b.nation.name);
    });

    return items;
  }, [gameState, player, ownershipIndex, search, filter]);

  const activeWarsCount = player.atWarWith.filter((id) => {
    const n = gameState.nations[id];
    return n && !n.isEliminated && (ownershipIndex.get(id)?.length ?? 0) > 0;
  }).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[84vh] border-rose-500/35">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-rose-500/25 bg-slate-950/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-rose-400" />
            <div>
              <h2 className="font-display text-base font-bold text-rose-100">War Room — Declare War on Any Country</h2>
              <p className="text-[11px] text-slate-400">
                Active wars: <strong className="text-rose-300">{activeWarsCount}</strong> · Attack distant states, break alliances/truces, or sever vassalage
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="p-4 space-y-3 border-b border-slate-800/80 bg-slate-950/40">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any country, empire, clique, or vassal..."
              autoFocus
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-950/90 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'war', label: `At War (${activeWarsCount})` },
                { id: 'neutral', label: 'Neutral' },
                { id: 'allies', label: 'Allies' },
                { id: 'vassals', label: 'Vassals' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition ${
                  filter === tab.id
                    ? tab.id === 'war'
                      ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                      : 'bg-amber-500/20 border-amber-400 text-amber-200'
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

        {/* Country List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {nationList.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-10">
              No matching nations found.
            </div>
          ) : (
            nationList.map(({ nation, provinceCount, troops }) => {
              const atWar = player.atWarWith.includes(nation.id);
              const isAlly = player.allies.includes(nation.id);
              const isOwnVassal = nation.overlordId === player.id;
              const isOverlord = player.overlordId === nation.id;
              const hasPass = !atWar && !isOwnVassal && !isOverlord && hasMilitaryAccess(gameState, player.id, nation.id);

              const actionLabel = isOwnVassal
                ? 'Break Vassal & War'
                : isOverlord
                  ? 'Independence War'
                  : isAlly
                    ? 'Break Ally & War'
                    : 'Declare War';

              return (
                <div
                  key={nation.id}
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition ${
                    atWar
                      ? 'bg-rose-950/35 border-rose-500/45'
                      : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <FlagImage
                      flag={nation.flag}
                      alt={nation.name}
                      className="w-10 h-6 rounded object-cover border border-white/20 shrink-0"
                      fallbackColor={nation.color}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-white/35 shrink-0"
                          style={{ backgroundColor: nation.color }}
                        />
                        <span className="text-xs font-bold text-slate-100 truncate">{nation.name}</span>
                        {atWar && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-600/80 text-white text-[9px] font-bold">
                            AT WAR
                          </span>
                        )}
                        {isAlly && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-600/70 text-white text-[9px] font-bold">
                            ALLY
                          </span>
                        )}
                        {isOwnVassal && (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-600/70 text-white text-[9px] font-bold">
                            YOUR VASSAL
                          </span>
                        )}
                        {isOverlord && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-600/80 text-white text-[9px] font-bold">
                            OVERLORD
                          </span>
                        )}
                        {hasPass && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-600/70 text-white text-[9px] font-bold">
                            PASS
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {nation.overlordId
                          ? `Vassal of ${gameState.nations[nation.overlordId]?.name ?? 'Overlord'}`
                          : GOVERNMENTS[nation.government].name}{' '}
                        · <span className="tabular-nums">{provinceCount} prov · {troops} troops</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onFocusNation(nation.id)}
                      title={`Locate ${nation.name} on map`}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                    >
                      <Crosshair className="w-3.5 h-3.5" />
                    </button>

                    {atWar ? (
                      <button
                        onClick={() => {
                          onOpenPeaceModal(nation.id);
                          onClose();
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                      >
                        <Handshake className="w-3.5 h-3.5" />
                        Peace
                      </button>
                    ) : (
                      <button
                        onClick={() => onDeclareWar(nation.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold transition"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        {actionLabel}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
