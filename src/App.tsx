import { useCallback, useEffect, useState } from 'react';
import { Crown, Trophy } from 'lucide-react';
import {
  UNCLAIMED_BRUSH_ID,
  type AirMissionKind,
  type DifficultyLevel,
  type FlagSpec,
  type GameState,
  type MapDisplaySettings,
  type MapMode,
  type Nation,
  type NationCustomizationPatch,
  type ScenarioDef,
} from './types/game';
import { deriveVassalColor, instantiateScenario } from './data/scenarios';
import {
  annexVassal,
  breakAlliance,
  buildAircraft,
  buildNuke,
  buildStructure,
  cancelAirOrder,
  cancelOrder,
  cancelNavalOrder,
  buildShips,
  colonizeProvince,
  declareIndependence,
  declareWar,
  demandVassalization,
  enableAllRearAutoMarch,
  formAlliance,
  formNation,
  fundRebels,
  grantTerritoryToVassal,
  improveRelations,
  launchNuke,
  liberateVassal,
  offerToBecomeVassal,
  placateVassal,
  proposeMilitaryAccess,
  proposePeaceConference,
  proposeRegionExchange,
  queueAirOrder,
  queueNavalOrder,
  queueOrder,
  recruitSpecialUnit,
  recruitTroops,
  releaseVassal,
  relocateCapital,
  resolveTurn,
  respondToDiplomaticOffer,
  revokeMilitaryAccess,
  sendUltimatum,
  setObserverMode,
  setRallyPoint,
  setVassalStance,
  setVassalTribute,
  signTradePact,
  subsidizeVassal,
  subvertVassal,
  suppressRebels,
  switchPlayerNation,
  toggleProvinceAutoMarch,
  updateNationCustomization,
  upgradeTechBranch,
} from './engine/gameEngine';
import { hasAnySave, loadLegacySave, normalizeLoadedGameState } from './services/saveService';
import { getNationTerritories } from './engine/selectors';
import { ScenarioLobby } from './components/ScenarioLobby';
import { WorldMap } from './components/WorldMap';
import { TopHud } from './components/TopHud';
import { TerritoryPanel } from './components/TerritoryPanel';
import { WorldChronicle } from './components/WorldChronicle';
import { CountryCustomizerModal } from './components/CountryCustomizerModal';
import { VassalManagerModal } from './components/VassalManagerModal';
import { PeaceTreatyModal } from './components/PeaceTreatyModal';
import { ScenarioEditorBar } from './components/ScenarioEditorBar';
import { SwitchNationModal } from './components/SwitchNationModal';
import { DiplomacyWarModal } from './components/DiplomacyWarModal';
import { DiplomaticInboxModal } from './components/DiplomaticInboxModal';
import { RegionExchangeModal } from './components/RegionExchangeModal';
import { TechDecisionsModal } from './components/TechDecisionsModal';
import { SaveLoadModal } from './components/SaveLoadModal';
import { TimelapseModal } from './components/TimelapseModal';
import { WorldLedgerModal } from './components/WorldLedgerModal';
import { SeaZonePanel } from './components/SeaZonePanel';
import { FlagImage } from './components/FlagImage';
import { DEFAULT_MAP_DISPLAY_SETTINGS } from './components/MapSettingsPopover';

const MAP_DISPLAY_STORAGE_KEY = 'sovereign_map_display_v1';

export function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [hasSavedGame, setHasSavedGame] = useState<boolean>(() => hasAnySave());

  const [selectedTerritoryId, setSelectedTerritoryId] = useState<string | null>(null);
  const [selectedSeaZoneId, setSelectedSeaZoneId] = useState<string | null>(null);
  const [targetingFromId, setTargetingFromId] = useState<string | null>(null);
  const [airTargeting, setAirTargeting] = useState<{ fromId: string; kind: AirMissionKind; aircraft: number } | null>(null);
  const [attackRatio, setAttackRatio] = useState<number>(0.6);
  const [focusTrigger, setFocusTrigger] = useState<{ territoryId: string; nonce: number } | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>('political');
  const [displaySettings, setDisplaySettings] = useState<MapDisplaySettings>(() => {
    try {
      const raw = localStorage.getItem(MAP_DISPLAY_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_MAP_DISPLAY_SETTINGS, ...JSON.parse(raw) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_MAP_DISPLAY_SETTINGS;
  });
  const [autoPlay, setAutoPlay] = useState(false);
  const [autoPlaySpeed, setAutoPlaySpeed] = useState<1 | 5 | 10>(1);

  const handleChangeDisplaySettings = useCallback((next: MapDisplaySettings) => {
    setDisplaySettings(next);
    try {
      localStorage.setItem(MAP_DISPLAY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  // Modals
  const [customizingNationId, setCustomizingNationId] = useState<string | null>(null);
  const [vassalModalOpts, setVassalModalOpts] = useState<{
    open: boolean;
    createMode?: boolean;
    preselectTerritory?: string | null;
  }>({ open: false });
  const [peaceTargetId, setPeaceTargetId] = useState<string | null>(null);
  const [exchangeTargetId, setExchangeTargetId] = useState<string | null>(null);
  const [showSwitchNationModal, setShowSwitchNationModal] = useState(false);
  const [showWarModal, setShowWarModal] = useState(false);
  const [showInboxModal, setShowInboxModal] = useState(false);
  const [techModalState, setTechModalState] = useState<{ open: boolean; tab: 'tech' | 'formables' | 'arsenal' }>({
    open: false,
    tab: 'tech',
  });
  const [showSaveLoadModal, setShowSaveLoadModal] = useState(false);
  const [showLobbyLoadModal, setShowLobbyLoadModal] = useState(false);
  const [showTimelapseModal, setShowTimelapseModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);

  // Map Editor
  const [editorMode, setEditorMode] = useState(false);
  const [paintNationId, setPaintNationId] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleStartScenario = (
    scenario: ScenarioDef,
    playerNationId: string,
    overrides: Record<string, NationCustomizationPatch>,
    difficulty: DifficultyLevel,
    openEditorImmediately = false,
    unclaimedRest?: boolean,
    observerMode = false
  ) => {
    const initial = instantiateScenario(scenario, playerNationId, overrides, difficulty, {
      unclaimedRest,
    });
    initial.observerMode = observerMode;
    setGameState(initial);
    const player = initial.nations[initial.playerNationId];
    setSelectedTerritoryId(player?.capitalId ?? null);
    setSelectedSeaZoneId(null);
    setTargetingFromId(null);
    setAutoPlay(observerMode);
    setEditorMode(openEditorImmediately);
    setPaintNationId(initial.playerNationId);
  };

  const handleLoadGameState = useCallback(
    (loaded: GameState, message?: string) => {
      const normalized = normalizeLoadedGameState(loaded);
      setGameState(normalized);
      setHasSavedGame(hasAnySave());
      setSelectedTerritoryId(normalized.nations[normalized.playerNationId]?.capitalId ?? null);
      setSelectedSeaZoneId(null);
      setTargetingFromId(null);
      setPaintNationId(normalized.playerNationId);
      setEditorMode(false);
      setAutoPlay(false);
      if (message) showToast(message);
    },
    [showToast]
  );

  const handleContinueSaved = () => {
    const legacy = loadLegacySave();
    if (legacy) handleLoadGameState(legacy, 'Loaded saved campaign.');
    else setShowLobbyLoadModal(true);
  };

  const handleEndTurn = useCallback(() => {
    setGameState((prev) => (prev ? resolveTurn(prev) : prev));
    setTargetingFromId(null);
    setAirTargeting(null);
  }, []);

  // Auto-play timer with variable speed
  useEffect(() => {
    if (!autoPlay || !gameState) return;
    const intervalMs = autoPlaySpeed === 10 ? 80 : autoPlaySpeed === 5 ? 220 : 900;
    const id = setInterval(() => {
      handleEndTurn();
    }, intervalMs);
    return () => clearInterval(id);
  }, [autoPlay, autoPlaySpeed, gameState, handleEndTurn]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!gameState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Escape') {
        setTargetingFromId(null);
        setAirTargeting(null);
        setCustomizingNationId(null);
        setPeaceTargetId(null);
        setExchangeTargetId(null);
        setVassalModalOpts({ open: false });
        setShowSwitchNationModal(false);
        setShowWarModal(false);
        setShowInboxModal(false);
        setTechModalState((s) => ({ ...s, open: false }));
        setShowSaveLoadModal(false);
        setShowTimelapseModal(false);
        setShowLedgerModal(false);
      } else if (
        e.code === 'Space' &&
        !customizingNationId &&
        !peaceTargetId &&
        !exchangeTargetId &&
        !vassalModalOpts.open &&
        !showSwitchNationModal &&
        !showWarModal &&
        !showInboxModal &&
        !techModalState.open &&
        !showSaveLoadModal &&
        !showTimelapseModal &&
        !showLedgerModal &&
        !editorMode
      ) {
        e.preventDefault();
        handleEndTurn();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    customizingNationId,
    peaceTargetId,
    exchangeTargetId,
    vassalModalOpts.open,
    showSwitchNationModal,
    showWarModal,
    showInboxModal,
    techModalState.open,
    showSaveLoadModal,
    showTimelapseModal,
    showLedgerModal,
    editorMode,
    handleEndTurn,
  ]);

  const handleSwitchPlayerNation = useCallback(
    (newNationId: string) => {
      if (!gameState) return;
      const target = gameState.nations[newNationId];
      if (!target) return;
      setGameState((prev) => (prev ? switchPlayerNation(prev, newNationId) : prev));
      setTargetingFromId(null);
      setSelectedSeaZoneId(null);
      setPeaceTargetId(null);
      setShowSwitchNationModal(false);
      const owned = getNationTerritories(gameState, newNationId);
      const focusId =
        target.capitalId && gameState.territories[target.capitalId]?.ownerId === newNationId
          ? target.capitalId
          : owned[0]?.id ?? null;
      if (focusId) {
        setSelectedTerritoryId(focusId);
        setFocusTrigger((prev) => ({ territoryId: focusId, nonce: (prev?.nonce ?? 0) + 1 }));
      } else {
        setSelectedTerritoryId(null);
      }
      showToast(`Now playing as ${target.name}!`);
    },
    [gameState, showToast]
  );

  const handleSelectOrPaintTerritory = (territoryId: string) => {
    if (!gameState) return;
    if (editorMode) {
      if (paintNationId === UNCLAIMED_BRUSH_ID) {
        setGameState((prev) => {
          if (!prev) return prev;
          const prevT = prev.territories[territoryId];
          if (!prevT) return prev;
          const oldOwnerId = prevT.ownerId;
          const nextTerritories = {
            ...prev.territories,
            [territoryId]: { ...prevT, ownerId: null, troops: 0, barracks: 0, fortLevel: 0 },
          };
          const nextNations = { ...prev.nations };
          if (oldOwnerId && nextNations[oldOwnerId]?.capitalId === territoryId) {
            const remaining = Object.values(nextTerritories).find((t) => t.ownerId === oldOwnerId);
            nextNations[oldOwnerId] = {
              ...nextNations[oldOwnerId],
              capitalId: remaining ? remaining.id : null,
            };
          }
          const nextOrders = prev.pendingOrders.filter(
            (o) => o.fromId !== territoryId && o.toId !== territoryId
          );
          return { ...prev, territories: nextTerritories, nations: nextNations, pendingOrders: nextOrders };
        });
        return;
      }

      if (paintNationId && gameState.nations[paintNationId]) {
        setGameState((prev) => {
          if (!prev) return prev;
          const prevT = prev.territories[territoryId];
          if (!prevT) return prev;
          const oldOwnerId = prevT.ownerId;
          const targetNation = prev.nations[paintNationId];
          const nextTerritories = {
            ...prev.territories,
            [territoryId]: {
              ...prevT,
              ownerId: paintNationId,
              troops: Math.max(prevT.troops, 10),
            },
          };
          const nextNations = { ...prev.nations };
          if (oldOwnerId && oldOwnerId !== paintNationId && nextNations[oldOwnerId]?.capitalId === territoryId) {
            const remaining = Object.values(nextTerritories).find((t) => t.ownerId === oldOwnerId);
            nextNations[oldOwnerId] = {
              ...nextNations[oldOwnerId],
              capitalId: remaining ? remaining.id : null,
            };
          }
          if (targetNation.isEliminated || !targetNation.capitalId) {
            nextNations[paintNationId] = {
              ...targetNation,
              isEliminated: false,
              capitalId: territoryId,
            };
          }
          return { ...prev, territories: nextTerritories, nations: nextNations };
        });
        return;
      }
    }
    setSelectedTerritoryId(territoryId);
  };

  const handleClearMapToUnclaimed = useCallback(() => {
    setGameState((prev) => {
      if (!prev) return prev;
      const nextTerritories: typeof prev.territories = {};
      for (const [tid, ts] of Object.entries(prev.territories)) {
        nextTerritories[tid] = { ...ts, ownerId: null, troops: 0, barracks: 0, fortLevel: 0 };
      }
      const nextNations: typeof prev.nations = {};
      for (const [nid, n] of Object.entries(prev.nations)) {
        nextNations[nid] = { ...n, capitalId: null };
      }
      return {
        ...prev,
        territories: nextTerritories,
        nations: nextNations,
        pendingOrders: [],
        lastTurnBattles: [],
      };
    });
    setSelectedTerritoryId(null);
    showToast('Map cleared to unclaimed land. Paint provinces before clicking Play Map.');
  }, [showToast]);

  const handleExitEditorMode = useCallback(() => {
    if (!gameState) {
      setEditorMode(false);
      return;
    }
    const playerOwned = getNationTerritories(gameState, gameState.playerNationId);
    if (playerOwned.length > 0) {
      setEditorMode(false);
      return;
    }
    const fallbackOwner = Object.values(gameState.territories).find((t) => t.ownerId)?.ownerId;
    if (!fallbackOwner) {
      showToast('Paint at least one province for a nation before playing!');
      return;
    }
    const switched = switchPlayerNation(gameState, fallbackOwner);
    setGameState(switched);
    setEditorMode(false);
    showToast(
      `Previous player owned 0 provinces — switched to ${switched.nations[fallbackOwner].name}.`
    );
  }, [gameState, showToast]);

  const handleCreateEditorNation = (opts: {
    name: string;
    color: string;
    flag: FlagSpec;
    overlordId: string | null;
    setAsPlayer?: boolean;
  }) => {
    if (!gameState) return;
    const newId = `ED_${Date.now().toString(36).toUpperCase()}`;
    const finalColor = opts.overlordId && gameState.nations[opts.overlordId]
      ? deriveVassalColor(gameState.nations[opts.overlordId].color, 1)
      : opts.color;

    const created: Nation = {
      id: newId,
      name: opts.name,
      color: finalColor,
      flag: opts.flag,
      government: 'kingdom',
      motto: 'Forged in the Cartographer’s Court',
      traits: [],
      capitalId: null,
      treasury: 320,
      manpower: 180,
      techLevel: 1,
      stability: 85,
      isPlayer: Boolean(opts.setAsPlayer),
      isEliminated: false,
      overlordId: opts.overlordId,
      tributeRate: 0.25,
      loyalty: 80,
      vassalStance: 'supportive',
      syncColorWithOverlord: Boolean(opts.overlordId),
      allies: [],
      atWarWith: [],
      truces: {},
      tradePacts: [],
      militaryAccess: [],
      relations: {},
      aiPersonality: 'balanced',
    };

    setGameState((prev) => {
      if (!prev) return prev;
      const nextNations = { ...prev.nations };
      if (opts.setAsPlayer) {
        for (const [k, v] of Object.entries(nextNations)) {
          nextNations[k] = { ...v, isPlayer: false };
        }
      }
      nextNations[newId] = created;
      return {
        ...prev,
        playerNationId: opts.setAsPlayer ? newId : prev.playerNationId,
        nations: nextNations,
      };
    });
    setPaintNationId(newId);
    showToast(
      opts.setAsPlayer
        ? `Created ${opts.name} as Player! Click provinces on the map to paint your realm.`
        : `Created ${opts.name}! Click territories on the map to assign them.`
    );
  };

  const handleExportScenario = () => {
    if (!gameState) return;
    const blob = new Blob([JSON.stringify(gameState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sovereign-${gameState.scenarioId}-turn${gameState.turn}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported custom scenario JSON.');
  };

  const handleImportScenario = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as GameState;
      if (!parsed.territories || !parsed.nations || !parsed.playerNationId) {
        throw new Error('Invalid scenario JSON');
      }
      setGameState(normalizeLoadedGameState(parsed));
      setPaintNationId(parsed.playerNationId);
      setSelectedTerritoryId(parsed.nations[parsed.playerNationId]?.capitalId ?? null);
      setSelectedSeaZoneId(null);
      showToast('Imported custom scenario successfully!');
    } catch {
      showToast('Could not parse custom scenario JSON.');
    }
  };

  if (!gameState) {
    return (
      <>
        <ScenarioLobby
          hasSavedGame={hasSavedGame}
          onContinueSaved={handleContinueSaved}
          onOpenLoadModal={() => setShowLobbyLoadModal(true)}
          onStartScenario={handleStartScenario}
        />
        {showLobbyLoadModal && (
          <SaveLoadModal
            mode="load"
            gameState={null}
            onLoadState={handleLoadGameState}
            onNotify={showToast}
            onClose={() => setShowLobbyLoadModal(false)}
          />
        )}
      </>
    );
  }

  const player = gameState.nations[gameState.playerNationId];
  const customizingNation = customizingNationId ? gameState.nations[customizingNationId] : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07101d]">
      <WorldMap
        gameState={gameState}
        selectedTerritoryId={selectedTerritoryId}
        selectedSeaZoneId={selectedSeaZoneId}
        targetingFromId={targetingFromId}
        airTargeting={airTargeting}
        attackRatio={attackRatio}
        onChangeAttackRatio={setAttackRatio}
        focusTrigger={focusTrigger}
        mapMode={mapMode}
        onChangeMapMode={setMapMode}
        displaySettings={displaySettings}
        onChangeDisplaySettings={handleChangeDisplaySettings}
        onSelectTerritory={handleSelectOrPaintTerritory}
        onSelectSeaZone={(szId) => {
          setSelectedSeaZoneId(szId);
          if (szId) setSelectedTerritoryId(null);
        }}
        editorPaintMode={editorMode}
        onProvinceOrder={(fromId, toId, troops, actingNationId) =>
          setGameState((prev) => (prev ? queueOrder(prev, fromId, toId, troops, actingNationId) : prev))
        }
        onNavalOrder={(ord) =>
          setGameState((prev) => (prev ? queueNavalOrder(prev, ord) : prev))
        }
        onAirOrder={(ord) => {
          setGameState((prev) => (prev ? queueAirOrder(prev, ord) : prev));
          showToast(`Queued ${ord.kind.replace('_', ' ').toUpperCase()} (${ord.aircraft} sq)!`);
        }}
        onCancelTargeting={() => setTargetingFromId(null)}
        onCancelAirTargeting={() => setAirTargeting(null)}
      />

      <TopHud
        gameState={gameState}
        editorMode={editorMode}
        onOpenCustomizer={() => setCustomizingNationId(player.id)}
        onOpenVassalManager={() => setVassalModalOpts({ open: true, createMode: false, preselectTerritory: null })}
        onOpenWarModal={() => setShowWarModal(true)}
        onOpenInbox={() => setShowInboxModal(true)}
        onOpenTechModal={(tab = 'tech') => setTechModalState({ open: true, tab })}
        onOpenLedger={() => setShowLedgerModal(true)}
        onOpenTimelapse={() => setShowTimelapseModal(true)}
        onToggleObserverMode={() => {
          const nextVal = !gameState.observerMode;
          setGameState((prev) => (prev ? setObserverMode(prev, nextVal) : prev));
          setAutoPlay(nextVal);
          showToast(nextVal ? 'Observer Mode ON — AI now controls every nation!' : 'Observer Mode OFF.');
        }}
        onToggleEditorMode={() => {
          if (editorMode) {
            handleExitEditorMode();
          } else {
            setEditorMode(true);
            setPaintNationId(player.id);
            setTargetingFromId(null);
          }
        }}
        onOpenSwitchNation={() => setShowSwitchNationModal(true)}
        onOpenSaveLoad={() => setShowSaveLoadModal(true)}
        onReturnToLobby={() => {
          setAutoPlay(false);
          setHasSavedGame(hasAnySave());
          setGameState(null);
        }}
      />

      {editorMode && (
        <ScenarioEditorBar
          gameState={gameState}
          activePaintNationId={paintNationId || player.id}
          onSelectPaintNation={setPaintNationId}
          onCreateCustomNation={handleCreateEditorNation}
          onSwitchPlayerNation={handleSwitchPlayerNation}
          onOpenSwitchNationModal={() => setShowSwitchNationModal(true)}
          onClearMapToUnclaimed={handleClearMapToUnclaimed}
          onExportScenario={handleExportScenario}
          onImportScenario={handleImportScenario}
          onPlayNow={handleExitEditorMode}
        />
      )}

      {selectedTerritoryId && !editorMode && (
        <TerritoryPanel
          gameState={gameState}
          territoryId={selectedTerritoryId}
          targetingFromId={targetingFromId}
          onClose={() => {
            setSelectedTerritoryId(null);
            setTargetingFromId(null);
          }}
          onSelectTerritory={(id) => {
            setSelectedTerritoryId(id);
            setTargetingFromId(null);
          }}
          onStartTargeting={(fromId) =>
            setTargetingFromId((prev) => (prev === fromId ? null : fromId))
          }
          onQueueOrder={(fromId, toId, troops, actingNationId) =>
            setGameState((prev) => (prev ? queueOrder(prev, fromId, toId, troops, actingNationId) : prev))
          }
          onCancelOrder={(orderId) =>
            setGameState((prev) => (prev ? cancelOrder(prev, orderId) : prev))
          }
          onRecruit={(tid, count) =>
            setGameState((prev) => (prev ? recruitTroops(prev, tid, count) : prev))
          }
          onBuild={(tid, kind) =>
            setGameState((prev) => (prev ? buildStructure(prev, tid, kind) : prev))
          }
          onBuildAircraft={(tid, count) =>
            setGameState((prev) => (prev ? buildAircraft(prev, tid, count) : prev))
          }
          onStartAirTargeting={(fromId, kind, aircraft) => {
            setTargetingFromId(null);
            setAirTargeting({ fromId, kind, aircraft });
          }}
          onCancelAirOrder={(ordId) =>
            setGameState((prev) => (prev ? cancelAirOrder(prev, ordId) : prev))
          }
          onOpenExchangeModal={(targetId) => setExchangeTargetId(targetId)}
          onRelocateCapital={(tid) =>
            setGameState((prev) => (prev ? relocateCapital(prev, prev.playerNationId, tid) : prev))
          }
          onReleaseSingleTerritoryAsVassal={(tid) =>
            setVassalModalOpts({ open: true, createMode: true, preselectTerritory: tid })
          }
          onGrantToVassal={(vid, tid) =>
            setGameState((prev) => (prev ? grantTerritoryToVassal(prev, prev.playerNationId, vid, tid) : prev))
          }
          onCustomizeNation={(nid) => setCustomizingNationId(nid)}
          onDeclareWar={(targetId) =>
            setGameState((prev) => (prev ? declareWar(prev, prev.playerNationId, targetId) : prev))
          }
          onOpenPeaceModal={(targetId) => setPeaceTargetId(targetId)}
          onImproveRelations={(targetId) =>
            setGameState((prev) => (prev ? improveRelations(prev, prev.playerNationId, targetId) : prev))
          }
          onFormAlliance={(targetId) => {
            const res = formAlliance(gameState, player.id, targetId);
            setGameState(res.state);
            showToast(res.accepted ? 'Alliance formed!' : 'Target needs higher relations (+20) to ally.');
          }}
          onBreakAlliance={(targetId) =>
            setGameState((prev) => (prev ? breakAlliance(prev, prev.playerNationId, targetId) : prev))
          }
          onSignTradePact={(targetId) =>
            setGameState((prev) => (prev ? signTradePact(prev, prev.playerNationId, targetId) : prev))
          }
          onProposeMilitaryAccess={(targetId) => {
            const res = proposeMilitaryAccess(gameState, player.id, targetId);
            setGameState(res.state);
            showToast(res.reason);
          }}
          onRevokeMilitaryAccess={(targetId) => {
            setGameState((prev) => (prev ? revokeMilitaryAccess(prev, prev.playerNationId, targetId) : prev));
            showToast('Army Pass Pact revoked — passing armies returned home.');
          }}
          onDemandVassalization={(targetId) => {
            const res = demandVassalization(gameState, player.id, targetId);
            setGameState(res.state);
            showToast(res.reason);
          }}
          onOfferBecomeVassal={(targetId) => {
            const res = offerToBecomeVassal(gameState, player.id, targetId);
            setGameState(res.state);
            showToast(res.reason);
          }}
          onDeclareIndependence={() =>
            setGameState((prev) => (prev ? declareIndependence(prev, prev.playerNationId) : prev))
          }
          onSwitchPlayerNation={handleSwitchPlayerNation}
          onColonizeProvince={(tid) => {
            setGameState((prev) => (prev ? colonizeProvince(prev, prev.playerNationId, tid) : prev));
            showToast(`Established outpost in ${tid}!`);
          }}
          onBuildShips={(tid, szId, count) =>
            setGameState((prev) => (prev ? buildShips(prev, tid, szId, count) : prev))
          }
          onSelectSeaZone={(szId) => {
            setSelectedSeaZoneId(szId);
            setSelectedTerritoryId(null);
          }}
          onQueueNavalOrder={(ord) =>
            setGameState((prev) => (prev ? queueNavalOrder(prev, ord) : prev))
          }
          onRecruitSpecial={(tid, kind, count) =>
            setGameState((prev) => (prev ? recruitSpecialUnit(prev, tid, kind, count) : prev))
          }
          onSuppressRebels={(tid) => {
            setGameState((prev) => (prev ? suppressRebels(prev, tid) : prev));
            showToast('Unrest suppressed (-35%).');
          }}
          onSetRallyPoint={(tid) => {
            setGameState((prev) => (prev ? setRallyPoint(prev, prev.playerNationId, tid) : prev));
            showToast(tid ? 'Rally Point set!' : 'Rally Point cleared.');
          }}
          onToggleAutoMarch={(tid) =>
            setGameState((prev) => (prev ? toggleProvinceAutoMarch(prev, tid) : prev))
          }
          onEnableAllRearAutoMarch={() => {
            setGameState((prev) => (prev ? enableAllRearAutoMarch(prev, prev.playerNationId) : prev));
            showToast('All rear garrisons set to Auto-March to Rally Point!');
          }}
          onSendUltimatum={(targetId, kind, territoryIds) => {
            const res = sendUltimatum(gameState, player.id, targetId, kind, territoryIds);
            setGameState(res.state);
            showToast(res.reason);
          }}
          onFundRebels={(tid) => {
            const res = fundRebels(gameState, player.id, tid);
            setGameState(res.state);
            showToast(res.message);
          }}
          onSubvertVassal={(vassalId) => {
            const res = subvertVassal(gameState, player.id, vassalId);
            setGameState(res.state);
            showToast(res.message);
          }}
          onLaunchNuke={(tid) => {
            const res = launchNuke(gameState, player.id, tid);
            setGameState(res.state);
            showToast(res.message);
          }}
        />
      )}

      {selectedSeaZoneId && !selectedTerritoryId && !editorMode && (
        <SeaZonePanel
          gameState={gameState}
          seaZoneId={selectedSeaZoneId}
          onClose={() => setSelectedSeaZoneId(null)}
          onSelectSeaZone={setSelectedSeaZoneId}
          onSelectTerritory={(tid) => {
            setSelectedSeaZoneId(null);
            setSelectedTerritoryId(tid);
          }}
          onBuildShips={(tid, szId, count) =>
            setGameState((prev) => (prev ? buildShips(prev, tid, szId, count) : prev))
          }
          onQueueNavalOrder={(ord) =>
            setGameState((prev) => (prev ? queueNavalOrder(prev, ord) : prev))
          }
          onCancelNavalOrder={(ordId) =>
            setGameState((prev) => (prev ? cancelNavalOrder(prev, ordId) : prev))
          }
        />
      )}

      {!editorMode && (
        <WorldChronicle
          events={gameState.events}
          pendingOrderCount={
            gameState.pendingOrders.length +
            (gameState.pendingNavalOrders?.length ?? 0) +
            (gameState.pendingAirOrders?.length ?? 0)
          }
          autoPlay={autoPlay}
          autoPlaySpeed={autoPlaySpeed}
          observerMode={gameState.observerMode}
          onChangeAutoPlaySpeed={setAutoPlaySpeed}
          onToggleAutoPlay={() => setAutoPlay((v) => !v)}
          onEndTurn={handleEndTurn}
          onFocusTerritory={(tid) => {
            setSelectedSeaZoneId(null);
            setSelectedTerritoryId(tid);
            setFocusTrigger((prev) => ({ territoryId: tid, nonce: (prev?.nonce ?? 0) + 1 }));
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 glass-panel px-4 py-2 rounded-full text-xs font-medium text-amber-200 border-amber-400/50">
          {toast}
        </div>
      )}

      {/* Modals */}
      {customizingNation && (
        <CountryCustomizerModal
          nation={customizingNation}
          overlordName={
            customizingNation.overlordId ? gameState.nations[customizingNation.overlordId]?.name : undefined
          }
          onSave={(patch) =>
            setGameState((prev) => (prev ? updateNationCustomization(prev, customizingNation.id, patch) : prev))
          }
          onClose={() => setCustomizingNationId(null)}
        />
      )}

      {vassalModalOpts.open && (
        <VassalManagerModal
          gameState={gameState}
          initialShowCreate={vassalModalOpts.createMode}
          preselectedTerritoryId={vassalModalOpts.preselectTerritory}
          onCustomizeVassal={(vid) => {
            setVassalModalOpts({ open: false });
            setCustomizingNationId(vid);
          }}
          onSetTribute={(vid, rate) =>
            setGameState((prev) => (prev ? setVassalTribute(prev, vid, rate) : prev))
          }
          onSetStance={(vid, stance) =>
            setGameState((prev) => (prev ? setVassalStance(prev, vid, stance) : prev))
          }
          onPlacate={(vid) =>
            setGameState((prev) => (prev ? placateVassal(prev, prev.playerNationId, vid) : prev))
          }
          onSubsidize={(vid) =>
            setGameState((prev) => (prev ? subsidizeVassal(prev, prev.playerNationId, vid) : prev))
          }
          onAnnex={(vid) =>
            setGameState((prev) => (prev ? annexVassal(prev, prev.playerNationId, vid) : prev))
          }
          onLiberate={(vid) =>
            setGameState((prev) => (prev ? liberateVassal(prev, prev.playerNationId, vid) : prev))
          }
          onReleaseVassal={(tIds, opts) => {
            setGameState((prev) => (prev ? releaseVassal(prev, prev.playerNationId, tIds, opts) : prev));
            showToast(`Established custom vassal: ${opts.name}`);
          }}
          onClose={() => setVassalModalOpts({ open: false })}
        />
      )}

      {peaceTargetId && (
        <PeaceTreatyModal
          gameState={gameState}
          targetNationId={peaceTargetId}
          onProposeConference={(terms) => {
            const res = proposePeaceConference(gameState, player.id, peaceTargetId, terms);
            setGameState(res.state);
            showToast(res.summary);
          }}
          onClose={() => setPeaceTargetId(null)}
        />
      )}

      {techModalState.open && (
        <TechDecisionsModal
          gameState={gameState}
          initialTab={techModalState.tab}
          onUpgradeBranch={(branch) => {
            setGameState((prev) => (prev ? upgradeTechBranch(prev, prev.playerNationId, branch) : prev));
          }}
          onFormNation={(formableId) => {
            const res = formNation(gameState, player.id, formableId);
            setGameState(res.state);
            showToast(res.message);
          }}
          onBuildNuke={() => {
            setGameState((prev) => (prev ? buildNuke(prev, prev.playerNationId) : prev));
            showToast('Built 1 Nuclear Warhead!');
          }}
          onClose={() => setTechModalState((s) => ({ ...s, open: false }))}
        />
      )}

      {showSaveLoadModal && (
        <SaveLoadModal
          mode="manage"
          gameState={gameState}
          onLoadState={handleLoadGameState}
          onNotify={(msg) => {
            setHasSavedGame(hasAnySave());
            showToast(msg);
          }}
          onClose={() => setShowSaveLoadModal(false)}
        />
      )}

      {showTimelapseModal && (
        <TimelapseModal
          gameState={gameState}
          onClose={() => setShowTimelapseModal(false)}
        />
      )}

      {showLedgerModal && (
        <WorldLedgerModal
          gameState={gameState}
          onFocusNation={(nationId) => {
            const target = gameState.nations[nationId];
            const owned = getNationTerritories(gameState, nationId);
            const focusId =
              target?.capitalId && gameState.territories[target.capitalId]?.ownerId === nationId
                ? target.capitalId
                : owned[0]?.id ?? null;
            if (focusId) {
              setSelectedSeaZoneId(null);
              setSelectedTerritoryId(focusId);
              setFocusTrigger((prev) => ({ territoryId: focusId, nonce: (prev?.nonce ?? 0) + 1 }));
            }
          }}
          onClose={() => setShowLedgerModal(false)}
        />
      )}

      {showSwitchNationModal && (
        <SwitchNationModal
          gameState={gameState}
          allowEmptyNations={editorMode}
          onSelectNation={handleSwitchPlayerNation}
          onClose={() => setShowSwitchNationModal(false)}
        />
      )}

      {showWarModal && (
        <DiplomacyWarModal
          gameState={gameState}
          onDeclareWar={(targetId) => {
            const targetName = gameState.nations[targetId]?.name ?? targetId;
            setGameState((prev) => (prev ? declareWar(prev, prev.playerNationId, targetId) : prev));
            showToast(`Declared war on ${targetName}!`);
          }}
          onOpenPeaceModal={(targetId) => setPeaceTargetId(targetId)}
          onFocusNation={(nationId) => {
            const target = gameState.nations[nationId];
            const owned = getNationTerritories(gameState, nationId);
            const focusId =
              target?.capitalId && gameState.territories[target.capitalId]?.ownerId === nationId
                ? target.capitalId
                : owned[0]?.id ?? null;
            if (focusId) {
              setSelectedSeaZoneId(null);
              setSelectedTerritoryId(focusId);
              setFocusTrigger((prev) => ({ territoryId: focusId, nonce: (prev?.nonce ?? 0) + 1 }));
            }
            setShowWarModal(false);
          }}
          onClose={() => setShowWarModal(false)}
        />
      )}

      {showInboxModal && (
        <DiplomaticInboxModal
          gameState={gameState}
          onRespond={(offerId, accept) => {
            const res = respondToDiplomaticOffer(gameState, offerId, accept);
            setGameState(res.state);
            showToast(res.message);
          }}
          onClose={() => setShowInboxModal(false)}
        />
      )}

      {exchangeTargetId && (
        <RegionExchangeModal
          gameState={gameState}
          targetNationId={exchangeTargetId}
          onPropose={(targetId, proposal) => {
            const res = proposeRegionExchange(gameState, player.id, targetId, proposal);
            setGameState(res.state);
            showToast(res.reason);
          }}
          onClose={() => setExchangeTargetId(null)}
        />
      )}

      {/* Victory Banner Modal */}
      {gameState.victoryAchieved && !gameState.sandboxContinued && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
              <Trophy className="w-8 h-8 text-amber-400" />
            </div>
            <div className="flex items-center justify-center gap-2">
              <FlagImage flag={player.flag} className="w-10 h-6 rounded object-cover" />
              <h2 className="font-display text-xl font-bold text-amber-100">Hegemony Achieved!</h2>
            </div>
            <p className="text-sm text-slate-300">
              {player.name} and its vassal network now command global supremacy in {gameState.scenarioTitle}.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() =>
                  setGameState((prev) => (prev ? { ...prev, sandboxContinued: true } : prev))
                }
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm"
              >
                <Crown className="w-4 h-4" />
                Keep Playing Sandbox
              </button>
              <button
                onClick={() => setGameState(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm"
              >
                Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
