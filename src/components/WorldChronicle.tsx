import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, FastForward, Pause, Play, ScrollText } from 'lucide-react';
import type { TurnEvent } from '../types/game';

interface WorldChronicleProps {
  events: TurnEvent[];
  pendingOrderCount: number;
  autoPlay: boolean;
  autoPlaySpeed: 1 | 5 | 10;
  observerMode?: boolean;
  onChangeAutoPlaySpeed: (speed: 1 | 5 | 10) => void;
  onToggleAutoPlay: () => void;
  onEndTurn: () => void;
  onFocusTerritory?: (territoryId: string) => void;
}

const EVENT_COLORS: Record<TurnEvent['kind'], string> = {
  war: 'text-rose-300',
  peace: 'text-emerald-300',
  conquest: 'text-amber-300',
  vassal: 'text-cyan-300',
  alliance: 'text-sky-300',
  economy: 'text-violet-300',
  rebellion: 'text-orange-300',
  system: 'text-slate-300',
};

export const WorldChronicle: React.FC<WorldChronicleProps> = ({
  events,
  pendingOrderCount,
  autoPlay,
  autoPlaySpeed,
  observerMode,
  onChangeAutoPlaySpeed,
  onToggleAutoPlay,
  onEndTurn,
  onFocusTerritory,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="absolute bottom-4 right-4 z-30 flex flex-col items-end gap-2 max-w-[calc(100vw-24px)]">
      {/* Collapsible Chronicle Log */}
      <div className="glass-panel rounded-2xl w-80 sm:w-96 overflow-hidden">
        <button
          onClick={() => setExpanded((v) => !v)}
          className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-slate-200 hover:bg-white/5 transition"
        >
          <span className="flex items-center gap-2">
            <ScrollText className="w-3.5 h-3.5 text-amber-400" />
            World Chronicle
            {events[0] && (
              <span className="text-[11px] font-normal text-slate-400 truncate max-w-[175px]">
                · {events[0].text}
              </span>
            )}
          </span>
          {expanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronUp className="w-4 h-4 text-slate-400" />}
        </button>

        {expanded && (
          <div className="max-h-44 overflow-y-auto px-3.5 pb-2.5 space-y-1.5 border-t border-slate-800/80 pt-2">
            {events.slice(0, 20).map((ev) => (
              <div
                key={ev.id}
                onClick={() => ev.focusTerritoryId && onFocusTerritory?.(ev.focusTerritoryId)}
                className={`text-[11px] leading-snug flex gap-2 ${
                  ev.focusTerritoryId ? 'cursor-pointer hover:bg-white/5 rounded px-1 -mx-1' : ''
                }`}
              >
                <span className="text-slate-500 tabular-nums shrink-0">T{ev.turn}</span>
                <span className={EVENT_COLORS[ev.kind]}>{ev.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Turn Controls */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {observerMode && (
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-[11px] font-bold">
            <Eye className="w-3.5 h-3.5" />
            AI Observer Active
          </div>
        )}

        <div className="glass-panel rounded-xl p-0.5 flex items-center gap-0.5">
          {([1, 5, 10] as const).map((sp) => (
            <button
              key={sp}
              onClick={() => onChangeAutoPlaySpeed(sp)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                autoPlaySpeed === sp ? 'bg-amber-500/25 text-amber-200' : 'text-slate-400 hover:text-white'
              }`}
              title={`Auto-turn speed ${sp}x`}
            >
              {sp}x
            </button>
          ))}
        </div>

        <button
          onClick={onToggleAutoPlay}
          className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition ${
            autoPlay
              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
              : 'glass-panel text-slate-200 hover:bg-slate-800/80'
          }`}
          title="Auto-Advance Turns"
        >
          {autoPlay ? <Pause className="w-4 h-4" /> : <FastForward className="w-4 h-4" />}
          <span>{autoPlay ? 'Pause' : 'Auto'}</span>
        </button>

        <button
          onClick={onEndTurn}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>End Turn</span>
          {pendingOrderCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-slate-950/25 text-[11px] tabular-nums">
              {pendingOrderCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
