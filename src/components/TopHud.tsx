import React from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Coins,
  Crown,
  FlaskConical,
  Home,
  Mail,
  Paintbrush,
  Sparkles,
  Swords,
  Users,
} from 'lucide-react';
import type { GameState } from '../types/game';
import {
  formatGameDate,
  getNationEconomy,
  getNationTotalAircraft,
  getNationTotalShips,
  getTechUpgradeCost,
  getVassalsOf,
} from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface TopHudProps {
  gameState: GameState;
  editorMode: boolean;
  onOpenCustomizer: () => void;
  onOpenVassalManager: () => void;
  onOpenWarModal: () => void;
  onOpenInbox: () => void;
  onUpgradeTech: () => void;
  onToggleEditorMode: () => void;
  onOpenSwitchNation: () => void;
  onSaveGame: () => void;
  onReturnToLobby: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  gameState,
  editorMode,
  onOpenCustomizer,
  onOpenVassalManager,
  onOpenWarModal,
  onOpenInbox,
  onUpgradeTech,
  onToggleEditorMode,
  onOpenSwitchNation,
  onSaveGame,
  onReturnToLobby,
}) => {
  const player = gameState.nations[gameState.playerNationId];
  const econ = getNationEconomy(gameState, player.id);
  const totalShips = getNationTotalShips(gameState, player.id);
  const totalAircraft = getNationTotalAircraft(gameState, player.id);
  const inboxCount = (gameState.incomingOffers ?? []).length;
  const vassals = getVassalsOf(gameState, player.id);
  const techCost = getTechUpgradeCost(player);
  const dateStr = formatGameDate(gameState.startYear, gameState.turn, gameState.monthsPerTurn);

  return (
    <header className="absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
      {/* Left: Player Nation Identity + Stats */}
      <div className="pointer-events-auto glass-panel rounded-2xl px-3 py-2 flex flex-wrap items-center gap-3">
        <button
          onClick={onOpenCustomizer}
          title="Customize Flag, Color, Name & Traits"
          className="group flex items-center gap-2.5 pr-2 text-left hover:opacity-95 transition"
        >
          <div className="w-11 h-7 rounded overflow-hidden border border-amber-400/60 shadow bg-slate-950 shrink-0 group-hover:scale-105 transition">
            <FlagImage flag={player.flag} alt={player.name} className="w-full h-full object-cover" fallbackColor={player.color} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold text-amber-100 truncate max-w-[150px]">
                {player.name}
              </span>
              <Sparkles className="w-3 h-3 text-amber-400 opacity-75 group-hover:opacity-100" />
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: player.color }} />
              {player.overlordId ? (
                <span className="text-cyan-300">Vassal of {gameState.nations[player.overlordId]?.name}</span>
              ) : (
                <span>{econ.territoryCount} Prov · {econ.totalTroops} Troops · ⚓{totalShips}{totalAircraft > 0 ? ` · ✈${totalAircraft}` : ''}</span>
              )}
            </div>
          </div>
        </button>

        <button
          onClick={onOpenSwitchNation}
          title="Switch Player Country"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-semibold mr-1 transition"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-amber-300" />
          <span className="hidden sm:inline xl:hidden">Switch</span>
          <span className="hidden xl:inline">Switch Country</span>
        </button>

        {/* Treasury */}
        <div className="flex items-center gap-1.5 px-2 border-l border-slate-700/70">
          <Coins className="w-4 h-4 text-amber-400" />
          <div className="tabular-nums">
            <div className="text-xs font-bold text-slate-100">{player.treasury.toLocaleString()}</div>
            <div className={`text-[10px] ${econ.netIncome >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {econ.netIncome >= 0 ? `+${econ.netIncome}` : econ.netIncome}/t
            </div>
          </div>
        </div>

        {/* Manpower */}
        <div className="flex items-center gap-1.5 px-2 border-l border-slate-800">
          <Users className="w-4 h-4 text-sky-400" />
          <div className="tabular-nums">
            <div className="text-xs font-bold text-slate-100">{player.manpower.toLocaleString()}</div>
            <div className="text-[10px] text-sky-300">+{econ.manpowerGain}/t</div>
          </div>
        </div>

        {/* Tech */}
        <button
          onClick={onUpgradeTech}
          disabled={player.techLevel >= 8 || player.treasury < techCost}
          title={player.techLevel >= 8 ? 'Max Tech Reached' : `Upgrade Tech to Lv.${player.techLevel + 1} (${techCost}g)`}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-700/80 disabled:opacity-50 transition"
        >
          <FlaskConical className="w-3.5 h-3.5 text-violet-400" />
          <div className="text-left tabular-nums">
            <div className="text-[11px] font-bold text-slate-100">Tech {player.techLevel}</div>
            <div className="text-[9px] text-violet-300">
              {player.techLevel >= 8 ? 'MAX' : `${techCost}g`}
            </div>
          </div>
        </button>

        {/* Vassals Button */}
        <button
          onClick={onOpenVassalManager}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-semibold transition"
        >
          <Crown className="w-3.5 h-3.5 text-amber-400" />
          <span>Vassals ({vassals.length})</span>
        </button>

        {/* War Room / Declare War Button */}
        <button
          onClick={onOpenWarModal}
          title="Declare War on Any Country / Manage Wars"
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-semibold transition"
        >
          <Swords className="w-3.5 h-3.5 text-rose-400" />
          <span>War ({player.atWarWith.length})</span>
        </button>

        {/* Diplomatic Inbox Button */}
        <button
          onClick={onOpenInbox}
          title="Diplomatic Inbox — Incoming AI Offers"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
            inboxCount > 0
              ? 'bg-amber-500/25 hover:bg-amber-500/35 border-amber-400 text-amber-100 animate-pulse'
              : 'bg-slate-900/70 hover:bg-slate-800 border-slate-700/80 text-slate-300'
          }`}
        >
          <Mail className={`w-3.5 h-3.5 ${inboxCount > 0 ? 'text-amber-300' : 'text-slate-400'}`} />
          <span>Inbox{inboxCount > 0 ? ` (${inboxCount})` : ''}</span>
        </button>
      </div>

      {/* Right: Date, Editor, Save & Lobby */}
      <div className="pointer-events-auto glass-panel rounded-2xl px-3 py-2 flex items-center gap-2">
        <div className="pr-2 border-r border-slate-700/70 text-right tabular-nums">
          <div className="text-xs font-bold text-amber-200">{dateStr}</div>
          <div className="text-[10px] text-slate-400">Turn {gameState.turn}</div>
        </div>

        <button
          onClick={onToggleEditorMode}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition ${
            editorMode
              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
              : 'bg-slate-900/70 border-slate-700/80 text-slate-300 hover:text-white'
          }`}
          title="Custom Map & Nation Editor"
        >
          <Paintbrush className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{editorMode ? 'Exit Editor' : 'Map Editor'}</span>
        </button>

        <button
          onClick={onSaveGame}
          className="p-2 rounded-xl bg-slate-900/70 border border-slate-700/80 text-slate-300 hover:text-amber-300 transition"
          title="Save Campaign"
        >
          <Bookmark className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onReturnToLobby}
          className="p-2 rounded-xl bg-slate-900/70 border border-slate-700/80 text-slate-300 hover:text-white transition"
          title="Scenario Lobby"
        >
          <Home className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
