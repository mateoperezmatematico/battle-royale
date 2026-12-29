import React from 'react';
import { ArrowLeftRight, Check, Footprints, Handshake, Mail, Shield, X } from 'lucide-react';
import type { DiplomaticOffer, GameState } from '../types/game';
import { WORLD_MAP } from '../data/worldMap';
import { FlagImage } from './FlagImage';

interface DiplomaticInboxModalProps {
  gameState: GameState;
  onRespond: (offerId: string, accept: boolean) => void;
  onClose: () => void;
}

const OFFER_META: Record<
  DiplomaticOffer['kind'],
  { label: string; badgeClass: string; icon: React.FC<{ className?: string }> }
> = {
  alliance: { label: 'Alliance', badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40', icon: Shield },
  military_access: { label: 'Army Pass Pact', badgeClass: 'bg-teal-500/20 text-teal-200 border-teal-400/40', icon: Footprints },
  trade_pact: { label: 'Trade Pact', badgeClass: 'bg-violet-500/20 text-violet-200 border-violet-400/40', icon: Handshake },
  peace: { label: 'White Peace', badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40', icon: Handshake },
  region_exchange: { label: 'Region Exchange', badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40', icon: ArrowLeftRight },
};

export const DiplomaticInboxModal: React.FC<DiplomaticInboxModalProps> = ({
  gameState,
  onRespond,
  onClose,
}) => {
  const offers = gameState.incomingOffers ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-xl rounded-2xl overflow-hidden flex flex-col max-h-[82vh] border-amber-400/35">
        <div className="px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Mail className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">Diplomatic Inbox</h2>
              <p className="text-[11px] text-slate-400">
                {offers.length} pending dispatch{offers.length === 1 ? '' : 'es'} from foreign chancelleries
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

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {offers.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-400">
              No pending diplomatic offers. AI nations send alliances, Army Pass Pacts, trade treaties, peace offers, and region exchanges as campaigns progress.
            </div>
          ) : (
            offers.map((off) => {
              const sender = gameState.nations[off.fromId];
              if (!sender) return null;
              const meta = OFFER_META[off.kind];
              const Icon = meta.icon;
              return (
                <div key={off.id} className="glass-subtle rounded-xl p-3.5 space-y-2.5 border border-slate-700/70">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FlagImage
                        flag={sender.flag}
                        alt={sender.name}
                        className="w-10 h-6 rounded object-cover border border-white/25 shrink-0"
                        fallbackColor={sender.color}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-100 truncate">{sender.name}</span>
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-semibold ${meta.badgeClass}`}>
                            <Icon className="w-2.5 h-2.5" />
                            {meta.label}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">Turn {off.turn}</div>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed">{off.summary}</p>

                  {off.kind === 'region_exchange' && off.exchange && (
                    <div className="grid grid-cols-2 gap-2 text-[10.5px] bg-slate-950/65 rounded-lg p-2 border border-slate-800">
                      <div>
                        <div className="text-emerald-300 font-semibold mb-1">You Receive:</div>
                        {off.exchange.giveTerritoryIds.map((tid) => (
                          <div key={tid} className="text-slate-200">• {WORLD_MAP.byId[tid]?.name ?? tid}</div>
                        ))}
                        {off.exchange.giveGold > 0 && (
                          <div className="text-amber-300">• {off.exchange.giveGold}g</div>
                        )}
                      </div>
                      <div>
                        <div className="text-rose-300 font-semibold mb-1">You Give:</div>
                        {off.exchange.receiveTerritoryIds.map((tid) => (
                          <div key={tid} className="text-slate-200">• {WORLD_MAP.byId[tid]?.name ?? tid}</div>
                        ))}
                        {off.exchange.receiveGold > 0 && (
                          <div className="text-amber-300">• {off.exchange.receiveGold}g</div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => onRespond(off.id, true)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Accept
                    </button>
                    <button
                      onClick={() => onRespond(off.id, false)}
                      className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-200 hover:text-rose-200 text-xs font-semibold transition"
                    >
                      Decline
                    </button>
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
