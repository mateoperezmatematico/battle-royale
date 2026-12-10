import React, { useState } from 'react';
import { Check, Crown, Handshake, Scale, X } from 'lucide-react';
import type { GameState } from '../types/game';
import { getPeaceTermsAcceptance } from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface PeaceTreatyModalProps {
  gameState: GameState;
  targetNationId: string;
  onPropose: (mode: 'white_peace' | 'reparations' | 'force_vassal') => void;
  onClose: () => void;
}

export const PeaceTreatyModal: React.FC<PeaceTreatyModalProps> = ({
  gameState,
  targetNationId,
  onPropose,
  onClose,
}) => {
  const [mode, setMode] = useState<'white_peace' | 'reparations' | 'force_vassal'>('force_vassal');
  const player = gameState.nations[gameState.playerNationId];
  const target = gameState.nations[targetNationId];
  if (!player || !target) return null;

  const whiteCheck = getPeaceTermsAcceptance(gameState, player.id, targetIdOr(target.id), 'white_peace');
  const repCheck = getPeaceTermsAcceptance(gameState, player.id, targetIdOr(target.id), 'reparations');
  const vassalCheck = getPeaceTermsAcceptance(gameState, player.id, targetIdOr(target.id), 'force_vassal');

  function targetIdOr(id: string) {
    return id;
  }

  const options = [
    {
      id: 'white_peace' as const,
      title: 'White Peace',
      desc: 'End hostilities immediately with a 5-turn truce. Current borders remain.',
      check: whiteCheck,
      icon: Handshake,
    },
    {
      id: 'reparations' as const,
      title: 'War Reparations',
      desc: 'End the war and extract up to 180 Gold from their treasury.',
      check: repCheck,
      icon: Scale,
    },
    {
      id: 'force_vassal' as const,
      title: 'Force Vassalization',
      desc: 'Subjugate them into your loyal vassal state paying ongoing tribute and joining your wars!',
      check: vassalCheck,
      icon: Crown,
    },
  ];

  const activeCheck = options.find((o) => o.id === mode)!.check;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-lg rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <FlagImage flag={target.flag} alt={target.name} className="w-8 h-5 rounded object-cover" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">
                Peace Negotiations — {target.name}
              </h2>
              <p className="text-xs text-slate-400">Select treaty terms to propose</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {options.map((opt) => {
            const Icon = opt.icon;
            const selected = mode === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setMode(opt.id)}
                className={`w-full p-3.5 rounded-xl border text-left transition ${
                  selected
                    ? 'bg-amber-500/15 border-amber-400'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-sm text-slate-100">
                    <Icon className="w-4 h-4 text-amber-400" />
                    {opt.title}
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      opt.check.accepted ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {opt.check.accepted ? 'Will Accept' : 'Will Refuse'} ({opt.check.score})
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{opt.desc}</p>
              </button>
            );
          })}

          <div className="text-xs text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2">
            {activeCheck.summary}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10">
            Cancel
          </button>
          <button
            disabled={!activeCheck.accepted}
            onClick={() => {
              onPropose(mode);
              onClose();
            }}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            Send Peace Treaty
          </button>
        </div>
      </div>
    </div>
  );
};
