import React, { useEffect, useMemo, useRef, useState } from 'react';
import { History, Pause, Play, X } from 'lucide-react';
import type { GameState } from '../types/game';
import { MAP_HEIGHT, MAP_WIDTH, WORLD_MAP } from '../data/worldMap';
import { reconstructOwnersAtTurn } from '../engine/supply';
import { FlagImage } from './FlagImage';

interface TimelapseModalProps {
  gameState: GameState;
  onClose: () => void;
}

export const TimelapseModal: React.FC<TimelapseModalProps> = ({ gameState, onClose }) => {
  const history = gameState.history ?? [];
  const [frameIdx, setFrameIdx] = useState(Math.max(0, history.length - 1));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 3 | 8>(3);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!playing || history.length <= 1) return;
    const ms = speed === 8 ? 110 : speed === 3 ? 280 : 750;
    const id = setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= history.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(id);
  }, [playing, speed, history.length]);

  const owners = useMemo(
    () => reconstructOwnersAtTurn(history, frameIdx, WORLD_MAP.territories.length),
    [history, frameIdx]
  );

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

    ctx.fillStyle = '#07365e';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.scale(s, s);
    for (let i = 0; i < WORLD_MAP.territories.length; i++) {
      const t = WORLD_MAP.territories[i];
      if (!t.path2d) continue;
      const oid = owners[i];
      const nation = oid ? gameState.nations[oid] : null;
      ctx.fillStyle = nation?.color ?? '#334155';
      ctx.fill(t.path2d);
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
      ctx.lineWidth = 0.6 / s;
      ctx.stroke(t.path2d);
    }
    ctx.restore();
  }, [owners, gameState.nations]);

  const entry = history[frameIdx];
  const topPowers = useMemo(() => {
    if (!entry?.stats) return [];
    return Object.entries(entry.stats)
      .sort((a, b) => b[1].provinces - a[1].provinces)
      .slice(0, 6);
  }, [entry]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-5xl rounded-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-5 py-3 border-b border-amber-500/20 bg-slate-950/70">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">
                World Timelapse Replay — {gameState.scenarioTitle}
              </h2>
              <p className="text-xs text-slate-400">
                {entry ? `${entry.date} (Turn ${entry.turn})` : 'No history recorded yet'} · {history.length} turn{history.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-4 overflow-y-auto">
          <div className="rounded-xl overflow-hidden border border-slate-700/80 bg-[#07365e]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          <div className="glass-subtle rounded-xl p-3 space-y-2 border border-slate-800">
            <div className="text-xs font-bold text-amber-200 uppercase tracking-wider">Top Powers</div>
            {topPowers.map(([nid, st], idx) => {
              const n = gameState.nations[nid];
              if (!n) return null;
              return (
                <div key={nid} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-slate-500 w-3 tabular-nums">{idx + 1}</span>
                    <FlagImage flag={n.flag} fallbackColor={n.color} className="w-5 h-3.5 rounded object-cover shrink-0" />
                    <span className="truncate text-slate-200">{n.name}</span>
                  </div>
                  <span className="text-amber-300 font-bold tabular-nums">{st.provinces}</span>
                </div>
              );
            })}
            {topPowers.length === 0 && <div className="text-xs text-slate-500">Advance turns to record history.</div>}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center gap-3">
          <button
            disabled={history.length <= 1}
            onClick={() => {
              if (!playing && frameIdx >= history.length - 1) setFrameIdx(0);
              setPlaying((v) => !v);
            }}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs disabled:opacity-40"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {playing ? 'Pause' : 'Play'}
          </button>

          <div className="flex gap-1">
            {([1, 3, 8] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`px-2 py-1 rounded text-[11px] font-bold border ${
                  speed === s ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(0, history.length - 1)}
            value={frameIdx}
            onChange={(e) => {
              setPlaying(false);
              setFrameIdx(Number(e.target.value));
            }}
            className="flex-1 min-w-[160px] accent-amber-400"
          />

          <span className="text-xs text-slate-300 tabular-nums shrink-0">
            T{entry?.turn ?? 1} / T{history[history.length - 1]?.turn ?? 1}
          </span>
        </div>
      </div>
    </div>
  );
};
