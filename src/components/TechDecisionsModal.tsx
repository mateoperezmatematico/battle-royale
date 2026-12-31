import React, { useState } from 'react';
import {
  Anchor,
  Crown,
  Factory,
  FlaskConical,
  Plane,
  Radiation,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import type { GameState, TechBranchId } from '../types/game';
import { FORMABLE_NATIONS, getFormableProgress } from '../data/formables';
import {
  canBuildNukes,
  getAirRange,
  getBranchUpgradeCost,
  getNukeCost,
  getShipTransportCapacity,
  getTechBranches,
} from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface TechDecisionsModalProps {
  gameState: GameState;
  initialTab?: 'tech' | 'formables' | 'arsenal';
  onUpgradeBranch: (branch: TechBranchId) => void;
  onFormNation: (formableId: string) => void;
  onBuildNuke: () => void;
  onClose: () => void;
}

const BRANCH_META: {
  id: TechBranchId;
  title: string;
  icon: React.FC<{ className?: string }>;
  color: string;
  perks: string[];
}[] = [
  {
    id: 'land',
    title: 'Land Doctrine',
    icon: Shield,
    color: 'text-amber-400',
    perks: [
      'Lv 1: Baseline infantry tactics',
      'Lv 2: Unlocks Armor regiments (breakthrough bonus)',
      'Lv 3: +16% land attack & defense',
      'Lv 4: Halves encirclement attrition (6%)',
      'Lv 5: Elite Corps (+32% land combat)',
    ],
  },
  {
    id: 'naval',
    title: 'Naval Engineering',
    icon: Anchor,
    color: 'text-sky-400',
    perks: [
      'Lv 1: Baseline naval combat & 10 troop cap/ship',
      'Lv 2: Unlocks Marines (no amphibious penalty)',
      'Lv 3: Transport capacity increased to 14/ship',
      'Lv 4: +36% fleet power',
      'Lv 5: Blue-Water Hegemony (+48% fleet power)',
    ],
  },
  {
    id: 'air',
    title: 'Aviation & Radar',
    icon: Plane,
    color: 'text-cyan-400',
    perks: [
      'Lv 1: Baseline air range & dogfight power',
      'Lv 2: +42 air range & +14% air power',
      'Lv 3: Airbridge Supply to isolated airbases',
      'Lv 4: Long-range bombers (+126 range)',
      'Lv 5: Required for early Nuclear Program',
    ],
  },
  {
    id: 'industry',
    title: 'Industry & Logistics',
    icon: Factory,
    color: 'text-emerald-400',
    perks: [
      'Lv 1: Standard treasury & logistics',
      'Lv 2: 2-hop Auto-March to Rally Point',
      'Lv 3: +16% tax income & cheaper research',
      'Lv 4: +20% manpower gain (Nuclear prerequisite)',
      'Lv 5: Industrial Superpower (+32% tax)',
    ],
  },
];

export const TechDecisionsModal: React.FC<TechDecisionsModalProps> = ({
  gameState,
  initialTab = 'tech',
  onUpgradeBranch,
  onFormNation,
  onBuildNuke,
  onClose,
}) => {
  const [tab, setTab] = useState<'tech' | 'formables' | 'arsenal'>(initialTab);
  const player = gameState.nations[gameState.playerNationId];
  if (!player) return null;

  const branches = getTechBranches(player);
  const nukeUnlocked = canBuildNukes(gameState, player);
  const nukeCost = getNukeCost(player);

  const formableRows = FORMABLE_NATIONS.map((def) => ({
    def,
    prog: getFormableProgress(gameState, player.id, def),
  })).sort((a, b) => {
    if (a.prog.eligible !== b.prog.eligible) return a.prog.eligible ? -1 : 1;
    if (a.prog.alreadyFormed !== b.prog.alreadyFormed) return a.prog.alreadyFormed ? 1 : -1;
    return b.prog.ownedCount / b.prog.neededCount - a.prog.ownedCount / a.prog.neededCount;
  });

  const eligibleCount = formableRows.filter((r) => r.prog.eligible).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-3xl max-h-[88vh] rounded-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-violet-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">
                Research, Formable Nations &amp; Strategic Arsenal
              </h2>
              <p className="text-xs text-slate-400">
                {player.name} · Treasury: <strong className="text-amber-300">{player.treasury.toLocaleString()}g</strong> · Overall Tech {player.techLevel}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 px-5 pt-3 border-b border-slate-800/80 pb-2.5 bg-slate-950/30">
          <button
            onClick={() => setTab('tech')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              tab === 'tech'
                ? 'bg-violet-500/20 border-violet-400 text-violet-100'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Tech Tree (4 Branches)
          </button>
          <button
            onClick={() => setTab('formables')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              tab === 'formables'
                ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            Formable Nations
            {eligibleCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">
                {eligibleCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab('arsenal')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
              tab === 'arsenal'
                ? 'bg-rose-500/20 border-rose-400 text-rose-100'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Radiation className="w-3.5 h-3.5" />
            Arsenal &amp; Nukes ({player.nukes ?? 0})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'tech' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {BRANCH_META.map((bm) => {
                const Icon = bm.icon;
                const lv = branches[bm.id];
                const cost = getBranchUpgradeCost(player, bm.id);
                const maxed = lv >= 5;
                return (
                  <div key={bm.id} className="glass-subtle rounded-xl p-4 flex flex-col justify-between gap-3 border border-slate-800/80">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
                          <Icon className={`w-4 h-4 ${bm.color}`} />
                          {bm.title}
                        </div>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((pip) => (
                            <span
                              key={pip}
                              className={`w-3.5 h-2 rounded-sm ${pip <= lv ? 'bg-amber-400' : 'bg-slate-800'}`}
                            />
                          ))}
                        </div>
                      </div>
                      <ul className="space-y-1 text-[11px]">
                        {bm.perks.map((perk, idx) => {
                          const unlocked = idx + 1 <= lv;
                          return (
                            <li
                              key={perk}
                              className={unlocked ? 'text-emerald-300 font-medium' : 'text-slate-500'}
                            >
                              {unlocked ? '✓ ' : '• '}
                              {perk}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    <button
                      disabled={maxed || player.treasury < cost}
                      onClick={() => onUpgradeBranch(bm.id)}
                      className="w-full py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold disabled:opacity-40 transition"
                    >
                      {maxed ? 'MAX LEVEL (5/5)' : `Research Lv.${lv + 1} (${cost}g)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'formables' && (
            <div className="space-y-2.5">
              {formableRows.map(({ def, prog }) => {
                const pct = Math.min(100, Math.round((prog.ownedCount / Math.max(1, prog.neededCount)) * 100));
                return (
                  <div
                    key={def.id}
                    className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center gap-3 justify-between ${
                      prog.eligible
                        ? 'bg-amber-500/15 border-amber-400/70'
                        : 'bg-slate-900/70 border-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-12 h-8 rounded overflow-hidden border border-slate-600 shrink-0 mt-0.5">
                        <FlagImage flag={def.flag} alt={def.name} fallbackColor={def.color} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-sm text-amber-100">{def.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                            +{def.bonusTreasury}g · +{def.bonusStability}% Stab
                          </span>
                          {prog.alreadyFormed && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-semibold">
                              Formed
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{def.description}</p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="w-40 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${prog.eligible ? 'bg-amber-400' : 'bg-sky-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10.5px] text-slate-300 tabular-nums">
                            {prog.ownedCount} / {prog.neededCount} required ({pct}%)
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      disabled={!prog.eligible}
                      onClick={() => onFormNation(def.id)}
                      className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition ${
                        prog.eligible
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {prog.alreadyFormed ? 'Proclaimed' : 'Proclaim'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'arsenal' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="glass-subtle rounded-xl p-3.5 border border-slate-800">
                  <div className="text-xs font-semibold text-amber-200 mb-1">Armored Regiments</div>
                  <div className="text-[11px] text-slate-400 mb-2">
                    Breakthrough units (+1.8× power on Plains/Desert). Recruit in owned provinces.
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${branches.land >= 2 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                    {branches.land >= 2 ? 'Unlocked' : 'Requires Land Lv.2'}
                  </span>
                </div>
                <div className="glass-subtle rounded-xl p-3.5 border border-slate-800">
                  <div className="text-xs font-semibold text-sky-200 mb-1">Marine Corps</div>
                  <div className="text-[11px] text-slate-400 mb-2">
                    Eliminates amphibious crossing penalty &amp; adds +25% landing bonus. Coastal provinces only.
                  </div>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${branches.naval >= 2 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                    {branches.naval >= 2 ? 'Unlocked' : 'Requires Naval Lv.2'}
                  </span>
                </div>
                <div className="glass-subtle rounded-xl p-3.5 border border-slate-800">
                  <div className="text-xs font-semibold text-cyan-200 mb-1">Transport &amp; Air Range</div>
                  <div className="text-[11px] text-slate-300 space-y-1 tabular-nums">
                    <div>Ship Capacity: <strong>{getShipTransportCapacity(player)} troops/ship</strong></div>
                    <div>Air Range: <strong>{getAirRange(player)} px</strong></div>
                    <div>Airbridge: <strong>{branches.air >= 3 ? 'Active' : 'Air Lv.3'}</strong></div>
                  </div>
                </div>
              </div>

              <div className="rounded-xl p-4 bg-rose-950/30 border border-rose-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-rose-200">
                    <Radiation className="w-5 h-5 text-rose-400" />
                    Strategic Nuclear Program
                  </div>
                  <p className="text-xs text-slate-300 max-w-md">
                    Launch nuclear warheads from any enemy province panel while at war. Destroys 65% of enemy garrison, wipes forts/airbases, halves economy, and spikes unrest &amp; warscore (+18).
                  </p>
                  <div className="text-xs text-amber-200 pt-1">
                    Stockpile: <strong>{player.nukes ?? 0} / 5 Warheads</strong>
                    {!nukeUnlocked && (
                      <span className="ml-2 text-rose-300">(Unlocked in 1936+ scenarios OR Air Lv.5 &amp; Industry Lv.4)</span>
                    )}
                  </div>
                </div>
                <button
                  disabled={!nukeUnlocked || (player.nukes ?? 0) >= 5 || player.treasury < nukeCost}
                  onClick={onBuildNuke}
                  className="shrink-0 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs disabled:opacity-40 transition"
                >
                  {(player.nukes ?? 0) >= 5 ? 'Stockpile Full' : `Build Warhead (${nukeCost}g)`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
