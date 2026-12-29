import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Coins, X } from 'lucide-react';
import type { GameState, RegionExchangeProposal } from '../types/game';
import { WORLD_MAP } from '../data/worldMap';
import {
  getNationTerritories,
  getProvinceExchangeValue,
  getRegionExchangeAcceptance,
} from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface RegionExchangeModalProps {
  gameState: GameState;
  targetNationId: string;
  onPropose: (targetId: string, proposal: RegionExchangeProposal) => void;
  onClose: () => void;
}

export const RegionExchangeModal: React.FC<RegionExchangeModalProps> = ({
  gameState,
  targetNationId,
  onPropose,
  onClose,
}) => {
  const player = gameState.nations[gameState.playerNationId];
  const target = gameState.nations[targetNationId];

  const [giveIds, setGiveIds] = useState<string[]>([]);
  const [recvIds, setRecvIds] = useState<string[]>([]);
  const [giveGold, setGiveGold] = useState(0);
  const [recvGold, setRecvGold] = useState(0);

  const playerProvs = useMemo(
    () =>
      getNationTerritories(gameState, player.id)
        .filter((t) => t.id !== player.capitalId)
        .sort((a, b) => b.economy - a.economy),
    [gameState, player.id, player.capitalId]
  );

  const targetProvs = useMemo(
    () =>
      getNationTerritories(gameState, targetNationId)
        .filter((t) => t.id !== target?.capitalId)
        .sort((a, b) => b.economy - a.economy),
    [gameState, targetNationId, target?.capitalId]
  );

  if (!player || !target) return null;

  const proposal: RegionExchangeProposal = {
    giveTerritoryIds: giveIds,
    receiveTerritoryIds: recvIds,
    giveGold,
    receiveGold: recvGold,
  };
  const check = getRegionExchangeAcceptance(gameState, player.id, targetNationId, proposal);

  const toggle = (list: string[], setList: (next: string[]) => void, id: string) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-4xl max-h-[88vh] rounded-2xl overflow-hidden flex flex-col border-amber-400/35">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">
                Region Exchange — {player.name} &amp; {target.name}
              </h2>
              <p className="text-[11px] text-slate-400">
                Trade provinces (excluding capitals) and gold peacefully. Garrisons and aircraft relocate automatically.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two Columns */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Player Offer Column */}
          <div className="glass-subtle rounded-xl p-3.5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <FlagImage flag={player.flag} className="w-8 h-5 rounded object-cover" fallbackColor={player.color} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-amber-100 truncate">You Offer ({player.name})</div>
                <div className="text-[10px] text-slate-400">Treasury: {player.treasury.toLocaleString()}g</div>
              </div>
              <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
                Val: {check.giveValue}
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-950/60 px-2.5 py-2 rounded-lg border border-slate-800">
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Gold:</span>
              <input
                type="number"
                min={0}
                max={player.treasury}
                step={25}
                value={giveGold}
                onChange={(e) => setGiveGold(Math.max(0, Math.min(player.treasury, parseInt(e.target.value, 10) || 0)))}
                className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 text-xs tabular-nums"
              />
            </label>

            <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
              {playerProvs.length === 0 ? (
                <div className="text-[11px] text-slate-500 py-4 text-center">No non-capital provinces available.</div>
              ) : (
                playerProvs.map((t) => {
                  const selected = giveIds.includes(t.id);
                  const val = getProvinceExchangeValue(gameState, t.id, targetNationId);
                  return (
                    <button
                      key={t.id}
                      onClick={() => toggle(giveIds, setGiveIds, t.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left text-xs transition ${
                        selected
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                          : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="truncate">
                        {WORLD_MAP.byId[t.id]?.name ?? t.id}
                        <span className="text-[10px] text-slate-400 ml-1">E{t.economy}</span>
                      </span>
                      <span className="text-[10.5px] font-semibold tabular-nums ml-2">{val}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Target Request Column */}
          <div className="glass-subtle rounded-xl p-3.5 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <FlagImage flag={target.flag} className="w-8 h-5 rounded object-cover" fallbackColor={target.color} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-sky-100 truncate">You Request ({target.name})</div>
                <div className="text-[10px] text-slate-400">Treasury: {target.treasury.toLocaleString()}g</div>
              </div>
              <span className="text-[11px] font-bold text-rose-300 tabular-nums">
                Cost: {check.receiveValue}
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-950/60 px-2.5 py-2 rounded-lg border border-slate-800">
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Gold:</span>
              <input
                type="number"
                min={0}
                max={target.treasury}
                step={25}
                value={recvGold}
                onChange={(e) => setRecvGold(Math.max(0, Math.min(target.treasury, parseInt(e.target.value, 10) || 0)))}
                className="w-24 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 text-xs tabular-nums"
              />
            </label>

            <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
              {targetProvs.length === 0 ? (
                <div className="text-[11px] text-slate-500 py-4 text-center">No non-capital provinces available.</div>
              ) : (
                targetProvs.map((t) => {
                  const selected = recvIds.includes(t.id);
                  const val = getProvinceExchangeValue(gameState, t.id, targetNationId);
                  return (
                    <button
                      key={t.id}
                      onClick={() => toggle(recvIds, setRecvIds, t.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left text-xs transition ${
                        selected
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                          : 'bg-slate-900/75 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span className="truncate">
                        {WORLD_MAP.byId[t.id]?.name ?? t.id}
                        <span className="text-[10px] text-slate-400 ml-1">E{t.economy}</span>
                      </span>
                      <span className="text-[10.5px] font-semibold tabular-nums ml-2">{val}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer Acceptance Meter */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <span
              className={`font-bold px-2 py-0.5 rounded mr-2 tabular-nums ${
                check.accepted
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
              }`}
            >
              Score {check.score >= 0 ? `+${check.score}` : check.score}
            </span>
            <span className="text-slate-300">{check.reason}</span>
          </div>

          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/10">
              Cancel
            </button>
            <button
              disabled={!check.accepted}
              onClick={() => {
                onPropose(targetNationId, proposal);
                onClose();
              }}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-40 transition"
            >
              <Check className="w-3.5 h-3.5" />
              Propose Exchange
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
