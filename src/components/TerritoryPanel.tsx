import React, { useEffect, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  Building2,
  Castle,
  Compass,
  Crosshair,
  Crown,
  Flag,
  Flame,
  Footprints,
  Handshake,
  Heart,
  Landmark,
  Plane,
  Radiation,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { AirMissionKind, GameState, PendingNavalOrder } from '../types/game';
import { GOVERNMENTS } from '../data/governments';
import { findMatchingHistoricalRebellion } from '../data/historicalRebellions';
import { WORLD_MAP, getAllNeighbors, isSeaCrossing } from '../data/worldMap';
import {
  COLONIZE_GOLD_COST,
  COLONIZE_MANPOWER_COST,
  FUND_REBELS_COST,
  SHIP_TRANSPORT_CAPACITY,
  SUBVERT_VASSAL_COST,
  SUPPRESS_REBELS_GOLD,
  SUPPRESS_REBELS_MP,
} from '../engine/gameEngine';
import { computeSupplyMap } from '../engine/supply';
import {
  TERRAIN_DEFS,
  getAirRange,
  getAirbaseBuildCost,
  getAirbaseCapacity,
  getAircraftBuildCost,
  getArmorCost,
  getBecomeVassalAcceptance,
  getFleetInSeaZone,
  getMarineCost,
  getMilitaryAccessAcceptance,
  getNationEconomy,
  getRecruitCost,
  getShipBuildCost,
  getTechBranches,
  getUltimatumAcceptance,
  getVassalizationAcceptance,
  getVassalsOf,
  hasMilitaryAccess,
} from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface TerritoryPanelProps {
  gameState: GameState;
  territoryId: string;
  targetingFromId: string | null;
  onClose: () => void;
  onSelectTerritory: (id: string) => void;
  onStartTargeting: (fromId: string) => void;
  onQueueOrder: (fromId: string, toId: string, troops: number, actingNationId?: string) => void;
  onCancelOrder: (orderId: string) => void;
  onRecruit: (territoryId: string, count: number) => void;
  onBuild: (territoryId: string, kind: 'economy' | 'barracks' | 'fort' | 'airbase') => void;
  onBuildAircraft: (territoryId: string, count: number) => void;
  onStartAirTargeting: (fromId: string, kind: AirMissionKind, aircraft: number) => void;
  onCancelAirOrder: (orderId: string) => void;
  onOpenExchangeModal: (targetId: string) => void;
  onRelocateCapital: (territoryId: string) => void;
  onReleaseSingleTerritoryAsVassal: (territoryId: string) => void;
  onGrantToVassal: (vassalId: string, territoryId: string) => void;
  onCustomizeNation: (nationId: string) => void;
  onDeclareWar: (targetId: string) => void;
  onOpenPeaceModal: (targetId: string) => void;
  onImproveRelations: (targetId: string) => void;
  onFormAlliance: (targetId: string) => void;
  onBreakAlliance: (targetId: string) => void;
  onSignTradePact: (targetId: string) => void;
  onProposeMilitaryAccess: (targetId: string) => void;
  onRevokeMilitaryAccess: (targetId: string) => void;
  onDemandVassalization: (targetId: string) => void;
  onOfferBecomeVassal: (targetId: string) => void;
  onDeclareIndependence: () => void;
  onSwitchPlayerNation: (nationId: string) => void;
  onColonizeProvince: (territoryId: string) => void;
  onBuildShips: (territoryId: string, seaZoneId: string, count: number) => void;
  onSelectSeaZone: (seaZoneId: string) => void;
  onQueueNavalOrder: (order: Omit<PendingNavalOrder, 'id'>) => void;
  onRecruitSpecial: (territoryId: string, kind: 'armor' | 'marines', count: number) => void;
  onSuppressRebels: (territoryId: string) => void;
  onSetRallyPoint: (territoryId: string | null) => void;
  onToggleAutoMarch: (territoryId: string) => void;
  onEnableAllRearAutoMarch: () => void;
  onSendUltimatum: (targetId: string, kind: 'ceding' | 'vassal', territoryIds?: string[]) => void;
  onFundRebels: (territoryId: string) => void;
  onSubvertVassal: (vassalId: string) => void;
  onLaunchNuke: (territoryId: string) => void;
}

export const TerritoryPanel: React.FC<TerritoryPanelProps> = ({
  gameState,
  territoryId,
  targetingFromId,
  onClose,
  onSelectTerritory,
  onStartTargeting,
  onQueueOrder,
  onCancelOrder,
  onRecruit,
  onBuild,
  onBuildAircraft,
  onStartAirTargeting,
  onCancelAirOrder,
  onOpenExchangeModal,
  onRelocateCapital,
  onReleaseSingleTerritoryAsVassal,
  onGrantToVassal,
  onCustomizeNation,
  onDeclareWar,
  onOpenPeaceModal,
  onImproveRelations,
  onFormAlliance,
  onBreakAlliance,
  onSignTradePact,
  onProposeMilitaryAccess,
  onRevokeMilitaryAccess,
  onDemandVassalization,
  onOfferBecomeVassal,
  onDeclareIndependence,
  onSwitchPlayerNation,
  onColonizeProvince,
  onBuildShips,
  onSelectSeaZone,
  onQueueNavalOrder,
  onRecruitSpecial,
  onSuppressRebels,
  onSetRallyPoint,
  onToggleAutoMarch,
  onEnableAllRearAutoMarch,
  onSendUltimatum,
  onFundRebels,
  onSubvertVassal,
  onLaunchNuke,
}) => {
  const staticT = WORLD_MAP.byId[territoryId];
  const tState = gameState.territories[territoryId];
  if (!staticT || !tState) return null;

  const owner = tState.ownerId ? gameState.nations[tState.ownerId] : null;
  const player = gameState.nations[gameState.playerNationId];
  if (!player) return null;

  const neighborIds = getAllNeighbors(territoryId);
  const myStationed = tState.ownerId !== player.id ? tState.stationedArmies?.[player.id] ?? 0 : 0;
  const queuedFromHere = gameState.pendingOrders.filter(
    (o) => o.fromId === territoryId && o.nationId === player.id
  );
  const queuedOut = queuedFromHere.reduce((acc, o) => acc + o.troops, 0);
  const availableToSend =
    tState.ownerId === player.id
      ? Math.max(0, tState.troops - 1 - queuedOut)
      : Math.max(0, myStationed - queuedOut);

  const [sendAmount, setSendAmount] = useState(Math.max(1, Math.floor(availableToSend * 0.6)));
  const [recruitAmount, setRecruitAmount] = useState(10);
  const [grantVassalId, setGrantVassalId] = useState('');
  const [targetSeaZoneId, setTargetSeaZoneId] = useState('');
  const [airMissionKind, setAirMissionKind] = useState<AirMissionKind>('cas');

  useEffect(() => {
    setSendAmount(Math.max(1, Math.floor(availableToSend * 0.6)));
  }, [territoryId, availableToSend]);

  if (!owner) {
    const adjacentOwned = neighborIds.filter((nid) => gameState.territories[nid]?.ownerId === player.id);
    const canAffordOutpost = player.treasury >= COLONIZE_GOLD_COST && player.manpower >= COLONIZE_MANPOWER_COST;

    return (
      <aside className="absolute top-20 left-3 bottom-24 z-20 w-80 max-w-[calc(100vw-24px)] glass-panel rounded-2xl flex flex-col overflow-hidden">
        <div className="p-3.5 border-b border-amber-500/20 bg-slate-950/60 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-7 rounded bg-slate-800 border border-slate-600 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-amber-100 truncate">{staticT.name}</h3>
              <div className="text-xs text-amber-300/90 truncate">Unclaimed Frontier</div>
              <div className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
                <span>{staticT.countryName}</span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-800/90 text-amber-300">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: TERRAIN_DEFS[staticT.terrain].color }} />
                  {TERRAIN_DEFS[staticT.terrain].label} ({TERRAIN_DEFS[staticT.terrain].bonusText})
                </span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          <div className="grid grid-cols-4 gap-1.5 text-center glass-subtle rounded-xl p-2 tabular-nums">
            <div>
              <div className="text-[10px] text-slate-400">Troops</div>
              <div className="text-sm font-bold text-slate-300">0</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Economy</div>
              <div className="text-sm font-bold text-emerald-300">{tState.economy}</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Barracks</div>
              <div className="text-sm font-bold text-slate-400">0</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Fort</div>
              <div className="text-sm font-bold text-slate-400">0</div>
            </div>
          </div>

          <div className="glass-subtle rounded-xl p-3 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
              <Flag className="w-3.5 h-3.5 text-amber-400" />
              Frontier Colonization
            </div>

            {adjacentOwned.length > 0 ? (
              <>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Your borders reach this unclaimed region. Establish an outpost immediately or march an expedition from a bordering province.
                </p>

                <button
                  disabled={!canAffordOutpost}
                  onClick={() => onColonizeProvince(territoryId)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold disabled:opacity-40 transition"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Establish Outpost ({COLONIZE_GOLD_COST}g · {COLONIZE_MANPOWER_COST} MP)
                </button>

                <div className="space-y-1 pt-1 border-t border-slate-800">
                  <div className="text-[10px] text-slate-400 font-semibold">March &amp; Claim (Next Turn):</div>
                  {adjacentOwned.map((adjId) => {
                    const adjStat = WORLD_MAP.byId[adjId];
                    const adjState = gameState.territories[adjId];
                    const adjQueued = gameState.pendingOrders
                      .filter((o) => o.fromId === adjId)
                      .reduce((a, o) => a + o.troops, 0);
                    const avail = Math.max(0, (adjState?.troops ?? 0) - 1 - adjQueued);
                    const sendCount = Math.max(1, Math.floor(avail * 0.5));
                    return (
                      <button
                        key={adjId}
                        disabled={avail <= 0}
                        onClick={() => onQueueOrder(adjId, territoryId, sendCount)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] disabled:opacity-40"
                      >
                        <span className="truncate text-slate-200">
                          {isSeaCrossing(adjId, territoryId) ? '⚓ ' : ''}
                          From {adjStat?.name ?? adjId}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-semibold tabular-nums">
                          {avail > 0 ? `Claim (${sendCount})` : 'No troops'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                This territory lies beyond your borders. Expand adjacent to it by land or sea lane to claim or colonize it.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400">Adjacent Land &amp; Sea Borders</div>
            <div className="flex flex-wrap gap-1">
              {neighborIds.map((nid) => {
                const nStat = WORLD_MAP.byId[nid];
                if (!nStat) return null;
                return (
                  <button
                    key={nid}
                    onClick={() => onSelectTerritory(nid)}
                    className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-300"
                  >
                    {isSeaCrossing(territoryId, nid) ? '⚓ ' : ''}
                    {nStat.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const isOwned = owner.id === player.id;
  const isVassalOfPlayer = owner.overlordId === player.id;
  const isPlayerVassalOfOwner = player.overlordId === owner.id;
  const isAtWar = player.atWarWith.includes(owner.id);
  const isAlly = player.allies.includes(owner.id);
  const hasTrade = player.tradePacts.includes(owner.id);
  const hasAccess = hasMilitaryAccess(gameState, player.id, owner.id);
  const isAutoAccess = isVassalOfPlayer || isPlayerVassalOfOwner;

  const playerVassals = getVassalsOf(gameState, player.id);
  const ownerEcon = getNationEconomy(gameState, owner.id);
  const gov = GOVERNMENTS[owner.government];

  const discount = player.traits.includes('golden_treasury') ? 0.85 : 1.0;
  const econCost = Math.round((55 + tState.economy * 8) * discount);
  const barracksCost = Math.round((70 + tState.barracks * 28) * discount);
  const fortCost = Math.round(
    (65 + tState.fortLevel * 32) * discount * (player.traits.includes('fortress_mentality') ? 0.78 : 1.0)
  );
  const recruitCost = getRecruitCost(player, recruitAmount);
  const vassalCheck = !isOwned && !owner.overlordId ? getVassalizationAcceptance(gameState, player.id, owner.id) : null;
  const accessCheck =
    !isOwned && !isAutoAccess && !isAtWar && !hasAccess
      ? getMilitaryAccessAcceptance(gameState, player.id, owner.id)
      : null;
  const becomeVassalCheck =
    !isOwned && !player.overlordId && !owner.overlordId
      ? getBecomeVassalAcceptance(gameState, player.id, owner.id)
      : null;

  return (
    <aside className="absolute top-20 left-3 bottom-24 z-20 w-80 max-w-[calc(100vw-24px)] glass-panel rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3.5 border-b border-amber-500/20 bg-slate-950/60 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <FlagImage
            flag={owner.flag}
            alt={owner.name}
            className="w-11 h-7 rounded object-cover border border-white/25 shrink-0"
            fallbackColor={owner.color}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-sm font-bold text-amber-100 truncate">{staticT.name}</h3>
              {owner.capitalId === territoryId && (
                <span title="Capital">
                  <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                </span>
              )}
            </div>
            <div className="text-xs text-slate-300 truncate">{owner.name}</div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>{staticT.countryName} · {gov.name}</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-slate-800/90 text-amber-300">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: TERRAIN_DEFS[staticT.terrain].color }} />
                {TERRAIN_DEFS[staticT.terrain].label} ({TERRAIN_DEFS[staticT.terrain].bonusText})
              </span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* Territory Stats */}
        <div className="grid grid-cols-4 gap-1.5 text-center glass-subtle rounded-xl p-2 tabular-nums">
          <div>
            <div className="text-[10px] text-slate-400">Troops</div>
            <div className="text-sm font-bold text-white">{tState.troops}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Economy</div>
            <div className="text-sm font-bold text-emerald-300">{tState.economy}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Barracks</div>
            <div className="text-sm font-bold text-sky-300">Lv.{tState.barracks}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Fort</div>
            <div className="text-sm font-bold text-amber-300">Lv.{tState.fortLevel}</div>
          </div>
        </div>

        {/* Supply & Unrest Status Bar */}
        {(() => {
          const supplied = computeSupplyMap(gameState)[territoryId] ?? false;
          const unrest = tState.unrest ?? 0;
          const histMovement = findMatchingHistoricalRebellion(gameState, territoryId, owner);
          const coreRevive =
            tState.coreNationId &&
            tState.coreNationId !== owner.id &&
            gameState.nations[tState.coreNationId]?.isEliminated
              ? gameState.nations[tState.coreNationId]
              : null;
          const movementLabel = coreRevive
            ? coreRevive.name
            : histMovement
              ? `${histMovement.name} (${histMovement.uprisingTitle})`
              : `Local Separatists (${staticT.name})`;
          return (
            <div className="space-y-1.5">
              <div
                className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                  supplied
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                }`}
              >
                <span>{supplied ? 'Supply Connected' : 'ENCIRCLED / Cut Off'}</span>
                {!supplied && <span className="text-[10px] font-bold">Attrition &amp; -30% Def</span>}
              </div>

              {(unrest > 0 || isOwned || histMovement || coreRevive) && (
                <div className="glass-subtle rounded-lg px-2.5 py-1.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-medium">Province Unrest</span>
                    <span className={`font-bold tabular-nums ${unrest >= 65 ? 'text-rose-400' : unrest >= 30 ? 'text-amber-300' : 'text-emerald-300'}`}>
                      {unrest}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${unrest >= 65 ? 'bg-rose-500' : unrest >= 30 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                      style={{ width: `${unrest}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-amber-200/85 truncate" title={movementLabel}>
                    Movement: <span className="font-semibold">{movementLabel}</span>
                  </div>
                  {isOwned && unrest > 0 && (
                    <button
                      disabled={player.treasury < SUPPRESS_REBELS_GOLD || player.manpower < SUPPRESS_REBELS_MP}
                      onClick={() => onSuppressRebels(territoryId)}
                      className="w-full mt-1 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[10.5px] font-semibold disabled:opacity-40"
                    >
                      Suppress Unrest (-35% · {SUPPRESS_REBELS_GOLD}g, {SUPPRESS_REBELS_MP} MP)
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* Owner Quick Customize */}
        {(isOwned || isVassalOfPlayer) && (
          <button
            onClick={() => onCustomizeNation(owner.id)}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-semibold transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Customize {isVassalOfPlayer ? 'Vassal' : 'Country'} Flag &amp; Color
          </button>
        )}

        {/* OWNED TERRITORY CONTROLS */}
        {isOwned && (
          <>
            {/* Recruit */}
            <div className="glass-subtle rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-400" />
                  Recruit Regiment
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {recruitCost.gold}g · {recruitCost.manpower} MP
                </span>
              </div>
              <div className="flex gap-1.5">
                {[5, 10, 25, 50].map((amt) => (
                  <button
                    key={amt}
                    onClick={() => setRecruitAmount(amt)}
                    className={`flex-1 py-1 rounded text-xs font-medium tabular-nums ${
                      recruitAmount === amt
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                        : 'bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    +{amt}
                  </button>
                ))}
              </div>
              <button
                disabled={player.treasury < recruitCost.gold || player.manpower < recruitCost.manpower}
                onClick={() => onRecruit(territoryId, recruitAmount)}
                className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-40 transition"
              >
                Raise +{recruitAmount} Troops
              </button>

              {/* Special Units: Armor & Marines */}
              {(() => {
                const br = getTechBranches(player);
                const armorCost = getArmorCost(player, 1);
                const armorCost3 = getArmorCost(player, 3);
                const marineCost = getMarineCost(player, 1);
                const marineCost3 = getMarineCost(player, 3);
                const isCoastal = staticT.adjacentSeaZones.length > 0;
                return (
                  <div className="pt-2 mt-1 border-t border-slate-800 space-y-1.5 text-[10.5px]">
                    <div className="flex items-center justify-between text-slate-300 tabular-nums">
                      <span>🛡 Armor: <strong>{tState.armor ?? 0}</strong></span>
                      <span>⚓ Marines: <strong>{tState.marines ?? 0}</strong></span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        disabled={br.land < 2 || player.treasury < armorCost.gold || player.manpower < armorCost.manpower}
                        title={br.land < 2 ? 'Requires Land Doctrine Lv.2' : `Armor +1 (${armorCost.gold}g)`}
                        onClick={() => onRecruitSpecial(territoryId, 'armor', 1)}
                        className="py-1 rounded bg-amber-600/80 hover:bg-amber-500 text-white font-semibold disabled:opacity-35"
                      >
                        {br.land < 2 ? 'Armor (L2)' : `+1 Armor (${armorCost.gold}g)`}
                      </button>
                      <button
                        disabled={br.land < 2 || player.treasury < armorCost3.gold || player.manpower < armorCost3.manpower}
                        onClick={() => onRecruitSpecial(territoryId, 'armor', 3)}
                        className="py-1 rounded bg-amber-700/80 hover:bg-amber-600 text-white font-semibold disabled:opacity-35"
                      >
                        +3 ({armorCost3.gold}g)
                      </button>
                      <button
                        disabled={br.naval < 2 || !isCoastal || player.treasury < marineCost.gold || player.manpower < marineCost.manpower}
                        title={!isCoastal ? 'Coastal province required' : br.naval < 2 ? 'Requires Naval Engineering Lv.2' : `Marines +1 (${marineCost.gold}g)`}
                        onClick={() => onRecruitSpecial(territoryId, 'marines', 1)}
                        className="py-1 rounded bg-teal-600/80 hover:bg-teal-500 text-white font-semibold disabled:opacity-35"
                      >
                        {!isCoastal ? 'Coast Only' : br.naval < 2 ? 'Marines (N2)' : `+1 Mar (${marineCost.gold}g)`}
                      </button>
                      <button
                        disabled={br.naval < 2 || !isCoastal || player.treasury < marineCost3.gold || player.manpower < marineCost3.manpower}
                        onClick={() => onRecruitSpecial(territoryId, 'marines', 3)}
                        className="py-1 rounded bg-teal-700/80 hover:bg-teal-600 text-white font-semibold disabled:opacity-35"
                      >
                        +3 ({marineCost3.gold}g)
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Rally Point & Auto-March */}
            <div className="glass-subtle rounded-xl p-3 space-y-1.5 border border-emerald-500/25">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-emerald-200 flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-emerald-400" />
                  Rally Point &amp; Auto-March
                </span>
                {player.rallyPointId === territoryId && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                    ACTIVE
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onSetRallyPoint(player.rallyPointId === territoryId ? null : territoryId)}
                  className="py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                >
                  {player.rallyPointId === territoryId ? 'Clear Rally' : 'Set as Rally'}
                </button>
                <button
                  disabled={!player.rallyPointId || player.rallyPointId === territoryId}
                  onClick={() => onToggleAutoMarch(territoryId)}
                  className={`py-1.5 rounded-lg text-[11px] font-semibold border disabled:opacity-40 ${
                    tState.autoMarchToRally
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  {tState.autoMarchToRally ? 'Auto-March ON' : 'Auto-March OFF'}
                </button>
              </div>
              {player.rallyPointId && (
                <button
                  onClick={onEnableAllRearAutoMarch}
                  className="w-full py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10.5px] text-emerald-300"
                >
                  Auto-March All Rear Garrisons → {WORLD_MAP.byId[player.rallyPointId]?.name ?? 'Rally'}
                </button>
              )}
            </div>

            {/* Military Orders */}
            <div className="glass-subtle rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 text-amber-400" />
                  March / Invade ({availableToSend} avail)
                </span>
                <button
                  disabled={availableToSend <= 0}
                  onClick={() => onStartTargeting(territoryId)}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                    targetingFromId === territoryId
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                  } disabled:opacity-40`}
                >
                  <Crosshair className="w-3 h-3" />
                  Pick on Map
                </button>
              </div>

              {availableToSend > 0 && (
                <>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={1}
                      max={availableToSend}
                      value={Math.min(sendAmount, availableToSend)}
                      onChange={(e) => setSendAmount(parseInt(e.target.value, 10))}
                      className="flex-1 accent-amber-400"
                    />
                    <span className="text-xs font-bold text-amber-200 w-9 text-right tabular-nums">
                      {Math.min(sendAmount, availableToSend)}
                    </span>
                  </div>

                  <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                    {neighborIds.map((nid) => {
                      const nStat = WORLD_MAP.byId[nid];
                      const nState = gameState.territories[nid];
                      const nOwner = nState?.ownerId ? gameState.nations[nState.ownerId] : null;
                      if (!nStat || !nState) return null;
                      const sea = isSeaCrossing(territoryId, nid);
                      const friendly = nOwner?.id === player.id;
                      const canPass = Boolean(nOwner && !friendly && hasMilitaryAccess(gameState, player.id, nOwner.id));
                      const unclaimed = !nOwner;
                      const isAllyTarget = Boolean(nOwner && !canPass && player.allies.includes(nOwner.id));
                      return (
                        <button
                          key={nid}
                          disabled={isAllyTarget}
                          onClick={() => onQueueOrder(territoryId, nid, Math.min(sendAmount, availableToSend), player.id)}
                          className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-[11px] disabled:opacity-40"
                        >
                          <span className="truncate text-slate-200">
                            {sea ? '⚓ ' : ''}
                            {nStat.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              friendly
                                ? 'bg-sky-500/20 text-sky-300'
                                : canPass
                                  ? 'bg-teal-500/20 text-teal-300'
                                  : unclaimed
                                    ? 'bg-amber-500/20 text-amber-300'
                                    : isAllyTarget
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {friendly ? 'Move' : canPass ? 'Pass' : unclaimed ? 'Claim' : isAllyTarget ? 'Ally' : `Attack (${nState.troops})`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {queuedFromHere.length > 0 && (
                <div className="pt-1.5 border-t border-slate-800 space-y-1">
                  <div className="text-[10px] text-amber-300 font-semibold">Queued Orders:</div>
                  {queuedFromHere.map((o) => (
                    <div key={o.id} className="flex items-center justify-between text-[11px] bg-slate-900/90 px-2 py-1 rounded">
                      <span>
                        → {WORLD_MAP.byId[o.toId]?.name} ({o.troops})
                      </span>
                      <button onClick={() => onCancelOrder(o.id)} className="text-rose-400 hover:text-rose-300">
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Naval Port & Shipyard (coastal owned provinces) */}
            {staticT.adjacentSeaZones.length > 0 && (() => {
              const activeSz = staticT.adjacentSeaZones.includes(targetSeaZoneId)
                ? targetSeaZoneId
                : staticT.adjacentSeaZones[0];
              const szName = WORLD_MAP.seaZoneById[activeSz]?.name ?? activeSz;
              const szOcc = (gameState.seaZones ?? {})[activeSz] ?? null;
              const szOccNation = szOcc ? gameState.nations[szOcc.ownerId] : null;
              const isBlockaded = Boolean(szOcc && szOcc.ownerId !== player.id);
              const fleet = getFleetInSeaZone(gameState, activeSz, player.id);
              const sCost1 = getShipBuildCost(player, 1);
              const sCost3 = getShipBuildCost(player, 3);
              const freeCap = Math.max(0, fleet.ships * SHIP_TRANSPORT_CAPACITY - fleet.embarkedTroops);
              const embarkCount = Math.min(availableToSend, freeCap);
              return (
                <div className="glass-subtle rounded-xl p-3 space-y-2 border border-sky-500/25">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-sky-200 flex items-center gap-1.5">
                      <Anchor className="w-3.5 h-3.5 text-sky-400" />
                      Naval Port &amp; Shipyard
                    </span>
                    <button
                      onClick={() => onSelectSeaZone(activeSz)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-200"
                    >
                      Open Sea
                    </button>
                  </div>
                  {staticT.adjacentSeaZones.length > 1 ? (
                    <select
                      value={activeSz}
                      onChange={(e) => setTargetSeaZoneId(e.target.value)}
                      className="w-full px-2 py-1 text-[11px] rounded bg-slate-950 border border-slate-700 text-slate-200"
                    >
                      {staticT.adjacentSeaZones.map((szId) => (
                        <option key={szId} value={szId}>
                          {WORLD_MAP.seaZoneById[szId]?.name ?? szId}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-[11px] text-slate-300">
                      {szName} · Fleet: <strong className="text-sky-300">⚓{fleet.ships}</strong>
                      {fleet.embarkedTroops > 0 ? ` (⚔${fleet.embarkedTroops})` : ''}
                    </div>
                  )}
                  {isBlockaded && szOccNation && (
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-rose-500/15 border border-rose-400/40 text-[10px] text-rose-200">
                      <ShieldAlert className="w-3 h-3 shrink-0 text-rose-400" />
                      Blockaded by <strong>{szOccNation.name}</strong>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      disabled={isBlockaded || player.treasury < sCost1.gold || player.manpower < sCost1.manpower}
                      onClick={() => onBuildShips(territoryId, activeSz, 1)}
                      className="py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold disabled:opacity-40"
                    >
                      +1 Ship ({sCost1.gold}g)
                    </button>
                    <button
                      disabled={isBlockaded || player.treasury < sCost3.gold || player.manpower < sCost3.manpower}
                      onClick={() => onBuildShips(territoryId, activeSz, 3)}
                      className="py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-[11px] font-semibold disabled:opacity-40"
                    >
                      +3 Ships ({sCost3.gold}g)
                    </button>
                  </div>
                  {fleet.ships > 0 && embarkCount > 0 && (
                    <button
                      onClick={() =>
                        onQueueNavalOrder({
                          nationId: player.id,
                          kind: 'embark',
                          fromId: territoryId,
                          toId: activeSz,
                          ships: 0,
                          troops: embarkCount,
                        })
                      }
                      className="w-full py-1.5 rounded-lg bg-teal-600/85 hover:bg-teal-500 text-white text-[11px] font-semibold"
                    >
                      Embark +{embarkCount} Troops to {szName}
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Infrastructure */}
            <div className="glass-subtle rounded-xl p-3 space-y-1.5">
              <div className="text-xs font-semibold text-slate-200 mb-1">Infrastructure</div>
              <button
                disabled={tState.economy >= 20 || player.treasury < econCost}
                onClick={() => onBuild(territoryId, 'economy')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs disabled:opacity-40"
              >
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-emerald-400" />
                  Invest Economy ({tState.economy}/20)
                </span>
                <span className="text-amber-300 tabular-nums">{tState.economy >= 20 ? 'MAX' : `${econCost}g`}</span>
              </button>
              <button
                disabled={tState.barracks >= 5 || player.treasury < barracksCost}
                onClick={() => onBuild(territoryId, 'barracks')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs disabled:opacity-40"
              >
                <span className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                  Upgrade Barracks ({tState.barracks}/5)
                </span>
                <span className="text-amber-300 tabular-nums">{tState.barracks >= 5 ? 'MAX' : `${barracksCost}g`}</span>
              </button>
              <button
                disabled={tState.fortLevel >= 5 || player.treasury < fortCost}
                onClick={() => onBuild(territoryId, 'fort')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs disabled:opacity-40"
              >
                <span className="flex items-center gap-1.5">
                  <Castle className="w-3.5 h-3.5 text-amber-400" />
                  Fortify Bastion ({tState.fortLevel}/5)
                </span>
                <span className="text-amber-300 tabular-nums">{tState.fortLevel >= 5 ? 'MAX' : `${fortCost}g`}</span>
              </button>
              <button
                disabled={(tState.airbaseLevel ?? 0) >= 3 || player.treasury < getAirbaseBuildCost(player, tState.airbaseLevel ?? 0)}
                onClick={() => onBuild(territoryId, 'airbase')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs disabled:opacity-40"
              >
                <span className="flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-cyan-400" />
                  {(tState.airbaseLevel ?? 0) === 0 ? 'Build Airbase' : `Upgrade Airbase (${tState.airbaseLevel}/3)`}
                </span>
                <span className="text-amber-300 tabular-nums">
                  {(tState.airbaseLevel ?? 0) >= 3 ? 'MAX' : `${getAirbaseBuildCost(player, tState.airbaseLevel ?? 0)}g`}
                </span>
              </button>
            </div>

            {/* Airbase & Aviation Wing */}
            {(tState.airbaseLevel ?? 0) > 0 && (() => {
              const airCap = getAirbaseCapacity(tState);
              const stationedAir = tState.aircraft ?? 0;
              const queuedAirFromHere = (gameState.pendingAirOrders ?? []).filter(
                (o) => o.nationId === player.id && o.fromId === territoryId
              );
              const queuedAirCount = queuedAirFromHere.reduce((a, o) => a + o.aircraft, 0);
              const availAir = Math.max(0, stationedAir - queuedAirCount);
              const aCost1 = getAircraftBuildCost(player, 1);
              const aCost3 = getAircraftBuildCost(player, 3);
              const airRange = getAirRange(player);
              return (
                <div className="glass-subtle rounded-xl p-3 space-y-2 border border-cyan-500/30">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-200 flex items-center gap-1.5">
                      <Plane className="w-3.5 h-3.5 text-cyan-400" />
                      Airbase Lv.{tState.airbaseLevel} · Wing
                    </span>
                    <span className="text-[10px] text-slate-300 tabular-nums">
                      ✈{stationedAir}/{airCap} · R{airRange}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      disabled={stationedAir >= airCap || player.treasury < aCost1.gold || player.manpower < aCost1.manpower}
                      onClick={() => onBuildAircraft(territoryId, 1)}
                      className="py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold disabled:opacity-40"
                    >
                      +1 Sq ({aCost1.gold}g)
                    </button>
                    <button
                      disabled={stationedAir >= airCap || player.treasury < aCost3.gold || player.manpower < aCost3.manpower}
                      onClick={() => onBuildAircraft(territoryId, Math.min(3, airCap - stationedAir))}
                      className="py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 text-white text-[11px] font-semibold disabled:opacity-40"
                    >
                      +{Math.min(3, Math.max(1, airCap - stationedAir))} Sq ({getAircraftBuildCost(player, Math.min(3, Math.max(1, airCap - stationedAir))).gold}g)
                    </button>
                  </div>

                  {availAir > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-800">
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            { id: 'cas' as AirMissionKind, label: 'CAS' },
                            { id: 'strat_bomb' as AirMissionKind, label: 'Bomb' },
                            { id: 'air_superiority' as AirMissionKind, label: 'Air Sup' },
                            { id: 'rebase' as AirMissionKind, label: 'Rebase' },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setAirMissionKind(m.id)}
                            className={`py-1 rounded text-[10px] font-semibold border transition ${
                              airMissionKind === m.id
                                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => onStartAirTargeting(territoryId, airMissionKind, availAir)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold"
                      >
                        <Crosshair className="w-3 h-3" />
                        Launch {airMissionKind.replace('_', ' ').toUpperCase()} ({availAir} sq) on Map
                      </button>
                    </div>
                  )}

                  {queuedAirFromHere.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-800 space-y-1">
                      <div className="text-[10px] text-cyan-300 font-semibold">Queued Air Missions:</div>
                      {queuedAirFromHere.map((ao) => (
                        <div key={ao.id} className="flex items-center justify-between text-[10.5px] bg-slate-900/90 px-2 py-1 rounded">
                          <span className="truncate">
                            ✈{ao.aircraft} {ao.kind.replace('_', ' ')} → {WORLD_MAP.byId[ao.toId]?.name ?? ao.toId}
                          </span>
                          <button onClick={() => onCancelAirOrder(ao.id)} className="text-rose-400 hover:text-rose-300 ml-2 shrink-0">
                            Cancel
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Province Sovereignty Actions */}
            {owner.capitalId !== territoryId && (
              <div className="glass-subtle rounded-xl p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-200">Province Governance</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    disabled={player.treasury < 80}
                    onClick={() => onRelocateCapital(territoryId)}
                    className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] disabled:opacity-40"
                  >
                    <Landmark className="w-3 h-3 text-amber-400" />
                    Set Capital (80g)
                  </button>
                  <button
                    onClick={() => onReleaseSingleTerritoryAsVassal(territoryId)}
                    className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[11px] font-medium"
                  >
                    <Crown className="w-3 h-3" />
                    Release Vassal
                  </button>
                </div>
                {playerVassals.length > 0 && (
                  <div className="flex gap-1.5 pt-1">
                    <select
                      value={grantVassalId}
                      onChange={(e) => setGrantVassalId(e.target.value)}
                      className="flex-1 px-2 py-1 text-[11px] rounded bg-slate-950 border border-slate-700 text-slate-200"
                    >
                      <option value="">Grant to Vassal...</option>
                      {playerVassals.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={!grantVassalId}
                      onClick={() => {
                        if (grantVassalId) {
                          onGrantToVassal(grantVassalId, territoryId);
                          setGrantVassalId('');
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] disabled:opacity-40"
                    >
                      Cede
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* PLAYER PASSING ARMY ON FOREIGN TERRITORY */}
        {!isOwned && myStationed > 0 && (
          <div className="glass-subtle rounded-xl p-3 space-y-2 border border-teal-400/45 bg-teal-950/25">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-teal-200 flex items-center gap-1.5">
                <Footprints className="w-3.5 h-3.5 text-teal-300" />
                Your Passing Army ({myStationed})
              </span>
              <span className="text-[10px] text-teal-300/80 tabular-nums">{availableToSend} avail</span>
            </div>

            {availableToSend > 0 && (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={1}
                    max={availableToSend}
                    value={Math.min(sendAmount, availableToSend)}
                    onChange={(e) => setSendAmount(parseInt(e.target.value, 10))}
                    className="flex-1 accent-teal-400"
                  />
                  <span className="text-xs font-bold text-teal-200 w-9 text-right tabular-nums">
                    {Math.min(sendAmount, availableToSend)}
                  </span>
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                  {neighborIds.map((nid) => {
                    const nStat = WORLD_MAP.byId[nid];
                    const nState = gameState.territories[nid];
                    const nOwner = nState?.ownerId ? gameState.nations[nState.ownerId] : null;
                    if (!nStat || !nState) return null;
                    const friendly = nOwner?.id === player.id;
                    const canPass = Boolean(nOwner && !friendly && hasMilitaryAccess(gameState, player.id, nOwner.id));
                    const unclaimed = !nOwner;
                    const isAllyTarget = Boolean(nOwner && !canPass && player.allies.includes(nOwner.id));
                    return (
                      <button
                        key={nid}
                        disabled={isAllyTarget}
                        onClick={() => onQueueOrder(territoryId, nid, Math.min(sendAmount, availableToSend), player.id)}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-[11px] disabled:opacity-40"
                      >
                        <span className="truncate text-slate-200">
                          {isSeaCrossing(territoryId, nid) ? '⚓ ' : ''}
                          {nStat.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            friendly
                              ? 'bg-sky-500/20 text-sky-300'
                              : canPass
                                ? 'bg-teal-500/20 text-teal-300'
                                : unclaimed
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : isAllyTarget
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {friendly ? 'Return' : canPass ? 'Pass' : unclaimed ? 'Claim' : isAllyTarget ? 'Ally' : `Attack (${nState.troops})`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {queuedFromHere.length > 0 && (
              <div className="pt-1.5 border-t border-teal-800/60 space-y-1">
                <div className="text-[10px] text-teal-300 font-semibold">Queued Passing Orders:</div>
                {queuedFromHere.map((o) => (
                  <div key={o.id} className="flex items-center justify-between text-[11px] bg-slate-900/90 px-2 py-1 rounded">
                    <span>
                      → {WORLD_MAP.byId[o.toId]?.name} ({o.troops})
                    </span>
                    <button onClick={() => onCancelOrder(o.id)} className="text-rose-400 hover:text-rose-300">
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* FOREIGN NATION DIPLOMACY */}
        {!isOwned && (
          <div className="glass-subtle rounded-xl p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Foreign Relations</span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {ownerEcon.territoryCount} Prov · {ownerEcon.totalTroops} Troops
              </span>
            </div>

            {owner.overlordId && (
              <div className="text-xs px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-200">
                Subject Vassal of <strong>{gameState.nations[owner.overlordId]?.name}</strong> (Loyalty {owner.loyalty}%)
              </div>
            )}

            {isAutoAccess && (
              <div className="flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg bg-teal-500/15 border border-teal-400/35 text-teal-200">
                <Footprints className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                Automatic Army Pass Pact ({isVassalOfPlayer ? 'Vassal' : 'Overlord'})
              </div>
            )}

            {isPlayerVassalOfOwner && (
              <button
                onClick={onDeclareIndependence}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                <Flame className="w-3.5 h-3.5" />
                Declare Independence War!
              </button>
            )}

            {isVassalOfPlayer && (
              <button
                onClick={() => onDeclareWar(owner.id)}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white text-xs font-bold transition"
              >
                <Swords className="w-3.5 h-3.5" />
                Declare War (Sever Vassal)
              </button>
            )}

            {!isVassalOfPlayer && !isPlayerVassalOfOwner && (
              <div className="space-y-1.5">
                {isAtWar ? (
                  <button
                    onClick={() => onOpenPeaceModal(owner.id)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    <Handshake className="w-3.5 h-3.5" />
                    Negotiate Peace / Force Vassal
                  </button>
                ) : (
                  <button
                    onClick={() => onDeclareWar(owner.id)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-600/85 hover:bg-rose-500 text-white text-xs font-bold"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    Declare War
                  </button>
                )}

                {!isAtWar && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      disabled={player.treasury < 40}
                      onClick={() => onImproveRelations(owner.id)}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] disabled:opacity-40"
                    >
                      <Heart className="w-3 h-3 text-rose-400" />
                      Improve (40g)
                    </button>
                    <button
                      disabled={player.treasury < 50 || hasTrade}
                      onClick={() => onSignTradePact(owner.id)}
                      className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] disabled:opacity-40"
                    >
                      <Handshake className="w-3 h-3 text-violet-400" />
                      {hasTrade ? 'Trade Active' : 'Trade (50g)'}
                    </button>
                  </div>
                )}

                {/* Region Exchange (peaceful province/gold trade) */}
                {!isAtWar && (
                  <button
                    onClick={() => onOpenExchangeModal(owner.id)}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-medium transition"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Exchange Regions / Trade Gold
                  </button>
                )}

                {/* Army Pass Pact (Mutual Military Access) */}
                {!isAtWar && (
                  hasAccess ? (
                    <button
                      onClick={() => onRevokeMilitaryAccess(owner.id)}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-teal-500/20 hover:bg-rose-500/25 border border-teal-400/40 text-teal-200 hover:text-rose-200 text-[11px] font-medium transition"
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      Army Pass Active · Revoke Pass
                    </button>
                  ) : accessCheck && (
                    <button
                      onClick={() => onProposeMilitaryAccess(owner.id)}
                      title={accessCheck.reason}
                      className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium transition ${
                        accessCheck.accepted
                          ? 'bg-teal-500/25 hover:bg-teal-500/35 border border-teal-400/45 text-teal-200'
                          : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                      }`}
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      Army Pass Pact ({accessCheck.score})
                    </button>
                  )
                )}

                {!isAtWar && !owner.overlordId && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {isAlly ? (
                      <button
                        onClick={() => onBreakAlliance(owner.id)}
                        className="py-1.5 px-2 rounded-lg bg-amber-500/20 text-amber-200 text-[11px]"
                      >
                        Break Alliance
                      </button>
                    ) : (
                      <button
                        onClick={() => onFormAlliance(owner.id)}
                        className="py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px]"
                      >
                        Form Alliance
                      </button>
                    )}

                    {vassalCheck && (
                      <button
                        onClick={() => onDemandVassalization(owner.id)}
                        title={vassalCheck.reason}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-medium ${
                          vassalCheck.accepted
                            ? 'bg-cyan-500/25 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/40'
                            : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Vassalize ({vassalCheck.score})
                      </button>
                    )}
                  </div>
                )}

                {becomeVassalCheck && (
                  <button
                    onClick={() => onOfferBecomeVassal(owner.id)}
                    title={becomeVassalCheck.reason}
                    className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-medium transition ${
                      becomeVassalCheck.accepted
                        ? 'bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/45 text-indigo-200'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    Ask to Become Vassal ({becomeVassalCheck.score})
                  </button>
                )}
              </div>
            )}

            {/* Covert Ops, Ultimatums & Nuclear Strike */}
            {!isVassalOfPlayer && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="text-[10.5px] font-semibold text-amber-300/90 uppercase tracking-wider">
                  Covert Ops &amp; Ultimatums
                </div>
                {!isAtWar && !isPlayerVassalOfOwner && (() => {
                  const cedeCheck = getUltimatumAcceptance(gameState, player.id, owner.id, 'ceding', [territoryId]);
                  const vasCheck = getUltimatumAcceptance(gameState, player.id, owner.id, 'vassal');
                  return (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        disabled={owner.capitalId === territoryId}
                        title={cedeCheck.reason}
                        onClick={() => onSendUltimatum(owner.id, 'ceding', [territoryId])}
                        className="py-1.5 px-2 rounded-lg bg-orange-600/25 hover:bg-orange-600/40 border border-orange-400/45 text-orange-200 text-[10.5px] font-semibold disabled:opacity-35"
                      >
                        Ultimatum: Cede
                      </button>
                      <button
                        title={vasCheck.reason}
                        onClick={() => onSendUltimatum(owner.id, 'vassal')}
                        className="py-1.5 px-2 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/45 text-rose-200 text-[10.5px] font-semibold"
                      >
                        Ultimatum: Vassal
                      </button>
                    </div>
                  );
                })()}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    disabled={player.treasury < FUND_REBELS_COST}
                    onClick={() => onFundRebels(territoryId)}
                    className="py-1.5 px-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/35 border border-amber-400/40 text-amber-200 text-[10.5px] font-semibold disabled:opacity-40"
                  >
                    Fund Rebels ({FUND_REBELS_COST}g)
                  </button>
                  {owner.overlordId && owner.overlordId !== player.id && (
                    <button
                      disabled={player.treasury < SUBVERT_VASSAL_COST}
                      onClick={() => onSubvertVassal(owner.id)}
                      className="py-1.5 px-2 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/45 text-purple-200 text-[10.5px] font-semibold disabled:opacity-40"
                    >
                      Subvert ({SUBVERT_VASSAL_COST}g)
                    </button>
                  )}
                </div>
                {isAtWar && (player.nukes ?? 0) > 0 && (
                  <button
                    onClick={() => onLaunchNuke(territoryId)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 border border-rose-300/60 text-white text-xs font-extrabold tracking-wide shadow-lg shadow-rose-900/40"
                  >
                    <Radiation className="w-4 h-4 text-yellow-300" />
                    Launch Nuclear Strike ({player.nukes} left)
                  </button>
                )}
              </div>
            )}

            <button
              onClick={() => onSwitchPlayerNation(owner.id)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-xs font-semibold text-amber-200 transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Play as {owner.name}
            </button>

            <button
              onClick={() => onCustomizeNation(owner.id)}
              className="w-full py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-300"
            >
              Sandbox: Edit {owner.name} Flag / Color
            </button>
          </div>
        )}

        {/* Border Neighbors Quick Jump */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-slate-400">Adjacent Land &amp; Sea Borders</div>
          <div className="flex flex-wrap gap-1">
            {neighborIds.map((nid) => {
              const nStat = WORLD_MAP.byId[nid];
              if (!nStat) return null;
              return (
                <button
                  key={nid}
                  onClick={() => onSelectTerritory(nid)}
                  className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-300"
                >
                  {isSeaCrossing(territoryId, nid) ? '⚓ ' : ''}
                  {nStat.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
