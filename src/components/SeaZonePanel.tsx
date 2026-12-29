import React, { useState } from 'react';
import { Anchor, ArrowRight, Compass, Flag, Navigation, ShieldAlert, Ship, Swords, Users, X } from 'lucide-react';
import type { GameState, PendingNavalOrder } from '../types/game';
import { WORLD_MAP, getSeaZoneNeighbors } from '../data/worldMap';
import { SHIP_TRANSPORT_CAPACITY } from '../engine/gameEngine';
import { getShipBuildCost, hasMilitaryAccess } from '../engine/selectors';
import { FlagImage } from './FlagImage';

interface SeaZonePanelProps {
  gameState: GameState;
  seaZoneId: string;
  onClose: () => void;
  onSelectSeaZone: (seaZoneId: string) => void;
  onSelectTerritory: (territoryId: string) => void;
  onBuildShips: (territoryId: string, seaZoneId: string, count: number) => void;
  onQueueNavalOrder: (order: Omit<PendingNavalOrder, 'id'>) => void;
  onCancelNavalOrder: (orderId: string) => void;
}

export const SeaZonePanel: React.FC<SeaZonePanelProps> = ({
  gameState,
  seaZoneId,
  onClose,
  onSelectSeaZone,
  onSelectTerritory,
  onBuildShips,
  onQueueNavalOrder,
  onCancelNavalOrder,
}) => {
  const sz = WORLD_MAP.seaZoneById[seaZoneId];
  const player = gameState.nations[gameState.playerNationId];
  const [selectedPortId, setSelectedPortId] = useState<string>('');

  if (!sz || !player) return null;

  const occupant = (gameState.seaZones ?? {})[seaZoneId] ?? null;
  const occNation = occupant ? gameState.nations[occupant.ownerId] : null;
  const isMine = Boolean(occupant && occupant.ownerId === player.id);
  const isBlockaded = Boolean(occupant && occupant.ownerId !== player.id);
  const isOccWar = Boolean(occNation && player.atWarWith.includes(occNation.id));
  const isOccAlly = Boolean(
    occNation &&
      (player.allies.includes(occNation.id) ||
        occNation.overlordId === player.id ||
        player.overlordId === occNation.id)
  );

  const myFleet = isMine && occupant ? occupant : { ownerId: player.id, ships: 0, embarkedTroops: 0 };
  const myCapacity = myFleet.ships * SHIP_TRANSPORT_CAPACITY;
  const navOrders = (gameState.pendingNavalOrders ?? []).filter(
    (o) => o.nationId === player.id && (o.fromId === seaZoneId || o.toId === seaZoneId)
  );
  const queuedSailShips = (gameState.pendingNavalOrders ?? [])
    .filter((o) => o.kind === 'sail' && o.nationId === player.id && o.fromId === seaZoneId)
    .reduce((acc, o) => acc + o.ships, 0);
  const queuedOutTroops = (gameState.pendingNavalOrders ?? [])
    .filter((o) => (o.kind === 'sail' || o.kind === 'disembark') && o.nationId === player.id && o.fromId === seaZoneId)
    .reduce((acc, o) => acc + o.troops, 0);
  const queuedInTroops = (gameState.pendingNavalOrders ?? [])
    .filter((o) => o.kind === 'embark' && o.nationId === player.id && o.toId === seaZoneId)
    .reduce((acc, o) => acc + o.troops, 0);

  const availShips = Math.max(0, myFleet.ships - queuedSailShips);
  const availTroops = Math.max(0, myFleet.embarkedTroops - queuedOutTroops);
  const freeCap = Math.max(0, myCapacity - myFleet.embarkedTroops - queuedInTroops);

  const myPorts = sz.coastalProvinces
    .filter((pid) => {
      const t = gameState.territories[pid];
      return t && (t.ownerId === player.id || (t.stationedArmies?.[player.id] ?? 0) > 0);
    })
    .sort((a, b) => {
      const ta = gameState.territories[a];
      const tb = gameState.territories[b];
      const va = ta?.ownerId === player.id ? ta.troops : ta?.stationedArmies?.[player.id] ?? 0;
      const vb = tb?.ownerId === player.id ? tb.troops : tb?.stationedArmies?.[player.id] ?? 0;
      return vb - va;
    });
  const ownedPorts = myPorts.filter((pid) => gameState.territories[pid]?.ownerId === player.id);

  const activePort = ownedPorts.includes(selectedPortId) ? selectedPortId : ownedPorts[0] ?? '';
  const cost1 = getShipBuildCost(player, 1);
  const cost3 = getShipBuildCost(player, 3);
  const szNeighbors = getSeaZoneNeighbors(seaZoneId);

  const navalMult =
    1 +
    (player.techLevel - 1) * 0.12 +
    (player.traits.includes('maritime_hegemony') ? 0.25 : 0) +
    (player.traits.includes('iron_discipline') ? 0.08 : 0);
  const myNavalPower = Math.round(myFleet.ships * navalMult * 10) / 10;

  return (
    <aside className="absolute top-20 left-3 bottom-24 z-20 w-80 max-w-[calc(100vw-24px)] glass-panel rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-3.5 border-b border-sky-500/25 bg-slate-950/70 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {occNation ? (
            <FlagImage
              flag={occNation.flag}
              alt={occNation.name}
              className="w-10 h-7 rounded object-cover border border-white/25 shrink-0"
              fallbackColor={occNation.color}
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/50 flex items-center justify-center shrink-0">
              <Anchor className="w-5 h-5 text-sky-300" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-sky-100 truncate">{sz.name}</h3>
            <div className="text-[11px] text-sky-300/80">
              {occNation ? `Controlled by ${occNation.name}` : 'Unclaimed Open Waters'} · {sz.coastalProvinces.length} coasts
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {/* Single-Occupant Naval Controller Card */}
        <div className="glass-subtle rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
            <span className="flex items-center gap-1.5">
              <Ship className="w-3.5 h-3.5 text-sky-400" />
              Naval Control (1 Fleet Max)
            </span>
          </div>
          {!occupant || !occNation ? (
            <div className="text-[11px] text-slate-400">
              Unclaimed Open Waters — sail any fleet here or launch ships from a bordering port to control this sea region.
            </div>
          ) : (
            <div
              className={`flex items-center justify-between px-2.5 py-2 rounded-lg border text-xs ${
                isMine
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-100'
                  : isOccWar
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-100'
                    : isOccAlly
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                      : 'bg-slate-900/75 border-slate-800 text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <FlagImage flag={occNation.flag} className="w-6 h-4 rounded-sm object-cover shrink-0" fallbackColor={occNation.color} />
                <span className="truncate font-medium">{occNation.name}</span>
                {isOccWar && <span className="text-[9px] px-1 rounded bg-rose-600 text-white">WAR</span>}
                {isOccAlly && <span className="text-[9px] px-1 rounded bg-emerald-600 text-white">ALLY</span>}
              </div>
              <span className="tabular-nums text-[11px] shrink-0 ml-1">
                ⚓{occupant.ships}
                {occupant.embarkedTroops > 0 ? ` · ⚔${occupant.embarkedTroops}` : ''}
              </span>
            </div>
          )}
        </div>

        {/* Player Fleet Command */}
        {isMine && myFleet.ships > 0 && (
          <div className="glass-subtle rounded-xl p-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
              <div className="rounded-lg bg-slate-950/60 p-1.5">
                <div className="text-[9px] text-slate-400">Ships</div>
                <div className="text-sm font-bold text-sky-300">{myFleet.ships}</div>
              </div>
              <div className="rounded-lg bg-slate-950/60 p-1.5">
                <div className="text-[9px] text-slate-400">Embarked</div>
                <div className="text-sm font-bold text-amber-300">
                  {myFleet.embarkedTroops}/{myCapacity}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/60 p-1.5">
                <div className="text-[9px] text-slate-400">Power</div>
                <div className="text-sm font-bold text-white">{myNavalPower}</div>
              </div>
            </div>

            {/* Sail Fleet */}
            <div className="space-y-1">
              <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                <Navigation className="w-3 h-3 text-cyan-400" />
                Sail / Attack ({availShips} avail)
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {szNeighbors.map((nszId) => {
                  const nsz = WORLD_MAP.seaZoneById[nszId];
                  if (!nsz) return null;
                  const destOcc = (gameState.seaZones ?? {})[nszId] ?? null;
                  const destNation = destOcc ? gameState.nations[destOcc.ownerId] : null;
                  const isOwnDest = Boolean(destOcc && destOcc.ownerId === player.id);
                  const isAllyDest = Boolean(
                    destNation &&
                      (player.allies.includes(destNation.id) ||
                        destNation.overlordId === player.id ||
                        player.overlordId === destNation.id)
                  );
                  const isEnemyDest = Boolean(destOcc && !isOwnDest && !isAllyDest);

                  return (
                    <div key={nszId} className="flex items-center gap-1">
                      <button
                        disabled={availShips <= 0 || isAllyDest}
                        onClick={() =>
                          onQueueNavalOrder({
                            nationId: player.id,
                            kind: 'sail',
                            fromId: seaZoneId,
                            toId: nszId,
                            ships: availShips,
                            troops: Math.min(availTroops, availShips * SHIP_TRANSPORT_CAPACITY),
                          })
                        }
                        className="flex-1 flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900/85 hover:bg-slate-800 border border-slate-800 text-[11px] disabled:opacity-40"
                      >
                        <span className="truncate text-slate-200 flex items-center gap-1">
                          <ArrowRight className="w-3 h-3 text-cyan-400 shrink-0" />
                          {nsz.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold shrink-0 ml-1 ${
                            isEnemyDest
                              ? 'bg-rose-500/25 text-rose-300'
                              : isAllyDest
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : isOwnDest
                                  ? 'bg-sky-500/25 text-sky-300'
                                  : 'bg-cyan-500/20 text-cyan-300'
                          }`}
                        >
                          {isEnemyDest && destOcc
                            ? `Attack (⚓${destOcc.ships})`
                            : isAllyDest
                              ? 'Ally'
                              : isOwnDest
                                ? 'Merge'
                                : 'Sail'}
                        </span>
                      </button>
                      <button
                        onClick={() => onSelectSeaZone(nszId)}
                        className="px-1.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-400 hover:text-white"
                        title={`View ${nsz.name}`}
                      >
                        <Compass className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Embark troops from neighboring ports or passing armies */}
            {myPorts.length > 0 && freeCap > 0 && (
              <div className="space-y-1 pt-2 border-t border-slate-800">
                <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                  <Users className="w-3 h-3 text-amber-400" />
                  Embark Troops (cap {freeCap})
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                  {myPorts.slice(0, 12).map((pid) => {
                    const pStat = WORLD_MAP.byId[pid];
                    const pState = gameState.territories[pid];
                    if (!pState) return null;
                    const isOwner = pState.ownerId === player.id;
                    const pool = isOwner ? Math.max(0, pState.troops - 1) : pState.stationedArmies?.[player.id] ?? 0;
                    const queuedLand = gameState.pendingOrders
                      .filter((o) => o.fromId === pid && o.nationId === player.id)
                      .reduce((a, o) => a + o.troops, 0);
                    const queuedEmb = (gameState.pendingNavalOrders ?? [])
                      .filter((o) => o.kind === 'embark' && o.fromId === pid && o.nationId === player.id)
                      .reduce((a, o) => a + o.troops, 0);
                    const avail = Math.max(0, pool - queuedLand - queuedEmb);
                    const load = Math.min(avail, freeCap);
                    if (load <= 0) return null;
                    return (
                      <button
                        key={pid}
                        onClick={() =>
                          onQueueNavalOrder({
                            nationId: player.id,
                            kind: 'embark',
                            fromId: pid,
                            toId: seaZoneId,
                            ships: 0,
                            troops: load,
                          })
                        }
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px]"
                      >
                        <span className="truncate text-slate-200">
                          {pStat?.name ?? pid}
                          {!isOwner ? <span className="text-teal-300"> (Pass)</span> : null}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 text-[10px] font-semibold tabular-nums">
                          Embark +{load}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Amphibious Disembark / Pass Landing / Overseas Colonization / Invasion */}
            {availTroops > 0 && (
              <div className="space-y-1 pt-2 border-t border-slate-800">
                <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                  <Swords className="w-3 h-3 text-rose-400" />
                  Disembark / Invade ({availTroops} troops)
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {sz.coastalProvinces.slice(0, 30).map((pid) => {
                    const pStat = WORLD_MAP.byId[pid];
                    const pState = gameState.territories[pid];
                    if (!pStat || !pState) return null;
                    const owner = pState.ownerId ? gameState.nations[pState.ownerId] : null;
                    const friendly = owner?.id === player.id;
                    const canPass = Boolean(owner && !friendly && hasMilitaryAccess(gameState, player.id, owner.id));
                    const unclaimed = !owner;
                    const isAlly = Boolean(owner && !canPass && player.allies.includes(owner.id));
                    if (isAlly) return null;
                    return (
                      <button
                        key={pid}
                        onClick={() =>
                          onQueueNavalOrder({
                            nationId: player.id,
                            kind: 'disembark',
                            fromId: seaZoneId,
                            toId: pid,
                            ships: 0,
                            troops: availTroops,
                          })
                        }
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px]"
                      >
                        <span className="truncate text-slate-200">
                          {pStat.name}
                          {!friendly && !unclaimed && owner ? (
                            <span className="text-slate-400"> · {owner.name}</span>
                          ) : null}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold shrink-0 ml-1 ${
                            friendly
                              ? 'bg-sky-500/20 text-sky-300'
                              : canPass
                                ? 'bg-teal-500/20 text-teal-300'
                                : unclaimed
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {friendly ? 'Land' : canPass ? 'Pass' : unclaimed ? 'Colonize' : `Invade (${pState.troops})`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Build Ships from Bordering Port */}
        {ownedPorts.length > 0 && (
          <div className="glass-subtle rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-amber-400" />
                Shipyard (Launch into Sea)
              </span>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {cost1.gold}g · {cost1.manpower} MP/ship
              </span>
            </div>

            {isBlockaded && occNation && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/40 text-[11px] text-rose-200">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                Blockaded by <strong>{occNation.name}</strong> — break blockade to launch ships.
              </div>
            )}

            {ownedPorts.length > 1 && (
              <select
                value={activePort}
                onChange={(e) => setSelectedPortId(e.target.value)}
                className="w-full px-2 py-1 text-[11px] rounded bg-slate-950 border border-slate-700 text-slate-200"
              >
                {ownedPorts.map((pid) => (
                  <option key={pid} value={pid}>
                    Port: {WORLD_MAP.byId[pid]?.name ?? pid}
                  </option>
                ))}
              </select>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                disabled={isBlockaded || !activePort || player.treasury < cost1.gold || player.manpower < cost1.manpower}
                onClick={() => onBuildShips(activePort, seaZoneId, 1)}
                className="py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold disabled:opacity-40 transition"
              >
                +1 Ship ({cost1.gold}g)
              </button>
              <button
                disabled={isBlockaded || !activePort || player.treasury < cost3.gold || player.manpower < cost3.manpower}
                onClick={() => onBuildShips(activePort, seaZoneId, 3)}
                className="py-1.5 rounded-lg bg-sky-700 hover:bg-sky-600 text-white text-xs font-semibold disabled:opacity-40 transition"
              >
                +3 Ships ({cost3.gold}g)
              </button>
            </div>
          </div>
        )}

        {/* Queued Naval Orders */}
        {navOrders.length > 0 && (
          <div className="glass-subtle rounded-xl p-3 space-y-1.5">
            <div className="text-[11px] font-semibold text-cyan-300">Queued Naval Orders</div>
            {navOrders.map((o) => {
              const label =
                o.kind === 'sail'
                  ? `Sail ⚓${o.ships}${o.troops > 0 ? ` (+${o.troops})` : ''} → ${WORLD_MAP.seaZoneById[o.toId]?.name ?? o.toId}`
                  : o.kind === 'embark'
                    ? `Embark ${o.troops} from ${WORLD_MAP.byId[o.fromId]?.name ?? o.fromId}`
                    : `Land ${o.troops} → ${WORLD_MAP.byId[o.toId]?.name ?? o.toId}`;
              return (
                <div key={o.id} className="flex items-center justify-between text-[11px] bg-slate-900/90 px-2 py-1 rounded">
                  <span className="truncate text-slate-200">{label}</span>
                  <button onClick={() => onCancelNavalOrder(o.id)} className="text-rose-400 hover:text-rose-300 ml-2 shrink-0">
                    Cancel
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Coastal Provinces quick list */}
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-slate-400">Bordering Coasts</div>
          <div className="flex flex-wrap gap-1">
            {sz.coastalProvinces.slice(0, 24).map((pid) => {
              const pStat = WORLD_MAP.byId[pid];
              if (!pStat) return null;
              return (
                <button
                  key={pid}
                  onClick={() => onSelectTerritory(pid)}
                  className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-300"
                >
                  {pStat.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
