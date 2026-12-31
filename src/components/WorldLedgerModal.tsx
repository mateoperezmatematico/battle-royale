import React, { useMemo, useState } from 'react';
import { BarChart3, LineChart, X } from 'lucide-react';
import type { GameState } from '../types/game';
import {
  buildOwnershipIndex,
  getNationEconomy,
  getNationTotalAircraft,
  getNationTotalShips,
} from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface WorldLedgerModalProps {
  gameState: GameState;
  onFocusNation: (nationId: string) => void;
  onClose: () => void;
}

type SortKey = 'provinces' | 'troops' | 'ships' | 'air' | 'income' | 'tech' | 'stability' | 'wars';
type MetricKey = 'provinces' | 'troops' | 'economy';

export const WorldLedgerModal: React.FC<WorldLedgerModalProps> = ({
  gameState,
  onFocusNation,
  onClose,
}) => {
  const [tab, setTab] = useState<'rankings' | 'graphs'>('rankings');
  const [sortBy, setSortBy] = useState<SortKey>('provinces');
  const [metric, setMetric] = useState<MetricKey>('provinces');

  const rows = useMemo(() => {
    const idx = buildOwnershipIndex(gameState);
    return Object.values(gameState.nations)
      .filter((n) => !n.isEliminated)
      .map((n) => {
        const econ = getNationEconomy(gameState, n.id, idx);
        return {
          nation: n,
          provinces: econ.territoryCount,
          troops: econ.totalTroops,
          ships: getNationTotalShips(gameState, n.id),
          air: getNationTotalAircraft(gameState, n.id),
          income: econ.netIncome,
          tech: n.techLevel,
          stability: n.stability,
          wars: n.atWarWith.length,
        };
      })
      .sort((a, b) => b[sortBy] - a[sortBy]);
  }, [gameState, sortBy]);

  const history = gameState.history ?? [];
  const chartSeries = useMemo(() => {
    const topIds = Array.from(
      new Set([
        gameState.playerNationId,
        ...rows.slice(0, 6).map((r) => r.nation.id),
      ])
    ).slice(0, 7);

    let maxVal = 1;
    const series = topIds.map((nid) => {
      const n = gameState.nations[nid];
      const pts = history.map((h) => {
        const v = h.stats?.[nid]?.[metric] ?? 0;
        if (v > maxVal) maxVal = v;
        return v;
      });
      return { id: nid, name: n?.name ?? nid, color: n?.color ?? '#38bdf8', pts };
    });
    return { series, maxVal };
  }, [gameState, rows, history, metric]);

  const svgW = 680;
  const svgH = 260;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-4xl max-h-[88vh] rounded-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">World Ledger &amp; History Graphs</h2>
              <p className="text-xs text-slate-400">{rows.length} active sovereign nations &amp; vassals</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-5 py-2.5 border-b border-slate-800 bg-slate-950/30">
          <button
            onClick={() => setTab('rankings')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
              tab === 'rankings' ? 'bg-sky-500/20 border-sky-400 text-sky-100' : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Power Rankings
          </button>
          <button
            onClick={() => setTab('graphs')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
              tab === 'graphs' ? 'bg-amber-500/20 border-amber-400 text-amber-100' : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            <LineChart className="w-3.5 h-3.5" />
            History Graphs
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'rankings' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Nation</th>
                    {(
                      [
                        ['provinces', 'Prov'],
                        ['troops', 'Troops'],
                        ['ships', '⚓'],
                        ['air', '✈'],
                        ['income', 'Net/t'],
                        ['tech', 'Tech'],
                        ['stability', 'Stab'],
                        ['wars', 'Wars'],
                      ] as [SortKey, string][]
                    ).map(([key, label]) => (
                      <th
                        key={key}
                        onClick={() => setSortBy(key)}
                        className={`py-2 px-2 cursor-pointer text-right select-none hover:text-amber-200 ${
                          sortBy === key ? 'text-amber-300 font-bold' : ''
                        }`}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 tabular-nums">
                  {rows.slice(0, 60).map((r, i) => (
                    <tr
                      key={r.nation.id}
                      onClick={() => {
                        onFocusNation(r.nation.id);
                        onClose();
                      }}
                      className={`cursor-pointer hover:bg-white/5 transition ${
                        r.nation.id === gameState.playerNationId ? 'bg-amber-500/10' : ''
                      }`}
                    >
                      <td className="py-2 pr-2 text-slate-500">{i + 1}</td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <FlagImage flag={r.nation.flag} fallbackColor={r.nation.color} className="w-6 h-4 rounded object-cover shrink-0" />
                          <span className={`font-semibold truncate max-w-[170px] ${r.nation.id === gameState.playerNationId ? 'text-amber-200' : 'text-slate-100'}`}>
                            {r.nation.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-slate-200">{r.provinces}</td>
                      <td className="py-2 px-2 text-right text-slate-200">{r.troops}</td>
                      <td className="py-2 px-2 text-right text-sky-300">{r.ships}</td>
                      <td className="py-2 px-2 text-right text-cyan-300">{r.air}</td>
                      <td className={`py-2 px-2 text-right ${r.income >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        {r.income >= 0 ? `+${r.income}` : r.income}
                      </td>
                      <td className="py-2 px-2 text-right text-violet-300">{r.tech}</td>
                      <td className="py-2 px-2 text-right text-amber-200">{r.stability}%</td>
                      <td className={`py-2 px-2 text-right ${r.wars > 0 ? 'text-rose-400 font-bold' : 'text-slate-500'}`}>
                        {r.wars}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-2">
                {(['provinces', 'troops', 'economy'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMetric(m)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize border ${
                      metric === m ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {history.length < 2 ? (
                <div className="text-center py-12 text-xs text-slate-400">
                  Advance at least 2 turns to plot historical trends.
                </div>
              ) : (
                <div className="glass-subtle rounded-xl p-3 border border-slate-800">
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto">
                    {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                      const y = padT + plotH * (1 - f);
                      return (
                        <g key={f}>
                          <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke="#1e293b" strokeWidth={1} />
                          <text x={padL - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#94a3b8">
                            {Math.round(chartSeries.maxVal * f)}
                          </text>
                        </g>
                      );
                    })}

                    {chartSeries.series.map((s) => {
                      const d = s.pts
                        .map((v, i) => {
                          const x = padL + (i / Math.max(1, history.length - 1)) * plotW;
                          const y = padT + plotH * (1 - v / Math.max(1, chartSeries.maxVal));
                          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ');
                      return (
                        <path
                          key={s.id}
                          d={d}
                          fill="none"
                          stroke={s.color}
                          strokeWidth={s.id === gameState.playerNationId ? 3 : 2}
                          strokeLinejoin="round"
                        />
                      );
                    })}

                    <text x={padL} y={svgH - 6} fontSize={10} fill="#94a3b8">
                      T{history[0]?.turn}
                    </text>
                    <text x={svgW - padR} y={svgH - 6} textAnchor="end" fontSize={10} fill="#94a3b8">
                      T{history[history.length - 1]?.turn}
                    </text>
                  </svg>

                  <div className="flex flex-wrap gap-3 pt-2 px-1">
                    {chartSeries.series.map((s) => (
                      <div key={s.id} className="flex items-center gap-1.5 text-xs text-slate-200">
                        <span className="w-3 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                        <span>{s.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
