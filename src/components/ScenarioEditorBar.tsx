import React, { useState } from 'react';
import { Crown, Download, Flag, Paintbrush, Play, Plus, Upload } from 'lucide-react';
import type { FlagSpec, GameState, Nation } from '../types/game';
import { NATION_COLOR_PALETTE } from '../data/governments';
import { DEFAULT_CUSTOM_FLAG } from '../services/flagService';
import { FlagImage } from './FlagImage';
import { FlagPickerModal } from './FlagPickerModal';

interface ScenarioEditorBarProps {
  gameState: GameState;
  activePaintNationId: string;
  onSelectPaintNation: (nationId: string) => void;
  onCreateCustomNation: (opts: { name: string; color: string; flag: FlagSpec; overlordId: string | null }) => void;
  onExportScenario: () => void;
  onImportScenario: (jsonText: string) => void;
  onPlayNow: () => void;
}

export const ScenarioEditorBar: React.FC<ScenarioEditorBarProps> = ({
  gameState,
  activePaintNationId,
  onSelectPaintNation,
  onCreateCustomNation,
  onExportScenario,
  onImportScenario,
  onPlayNow,
}) => {
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('Custom Empire');
  const [newColor, setNewColor] = useState(NATION_COLOR_PALETTE[0]);
  const [newOverlord, setNewOverlord] = useState<string>('');
  const [newFlag, setNewFlag] = useState<FlagSpec>({
    kind: 'custom',
    config: DEFAULT_CUSTOM_FLAG,
    name: 'Custom Empire Banner',
  });
  const [showFlagPicker, setShowFlagPicker] = useState(false);

  const nations: Nation[] = Object.values(gameState.nations)
    .filter((n) => !n.isEliminated)
    .sort((a, b) => (a.isPlayer ? -1 : b.isPlayer ? 1 : a.name.localeCompare(b.name)));

  const activePaintNation = gameState.nations[activePaintNationId];

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportScenario(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <>
      <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 glass-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-3 max-w-[95vw]">
        <div className="flex items-center gap-2 text-xs text-emerald-300 font-semibold">
          <Paintbrush className="w-4 h-4" />
          <span>Map Brush:</span>
        </div>

        <div className="flex items-center gap-2">
          {activePaintNation && (
            <FlagImage
              flag={activePaintNation.flag}
              alt={activePaintNation.name}
              className="w-7 h-5 rounded object-cover border border-white/20"
            />
          )}
          <select
            value={activePaintNationId}
            onChange={(e) => onSelectPaintNation(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 max-w-[190px]"
          >
            {nations.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name} {n.overlordId ? '(Vassal)' : ''}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-semibold"
        >
          <Plus className="w-3.5 h-3.5" />
          New Nation / Vassal
        </button>

        <button
          onClick={onExportScenario}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
          title="Export Scenario JSON"
        >
          <Download className="w-3.5 h-3.5" />
          Export
        </button>

        <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          Import
          <input type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
        </label>

        <button
          onClick={onPlayNow}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
        >
          <Play className="w-3.5 h-3.5" />
          Play Map
        </button>
      </div>

      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 font-display text-base font-bold text-amber-100">
              <Crown className="w-4 h-4 text-amber-400" />
              Create Custom Nation on Map
            </div>

            <div className="flex items-center gap-3">
              <div className="w-24 aspect-[3/2] rounded-lg overflow-hidden border border-amber-400/40 bg-slate-950">
                <FlagImage flag={newFlag} alt={newName} className="w-full h-full object-contain" />
              </div>
              <button
                onClick={() => setShowFlagPicker(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-semibold"
              >
                <Flag className="w-3.5 h-3.5" />
                Choose Flag
              </button>
            </div>

            <div>
              <label className="text-xs text-slate-400">Nation Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 text-sm rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">Overlord (Optional Vassalage)</label>
              <select
                value={newOverlord}
                onChange={(e) => setNewOverlord(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 text-xs rounded-lg bg-slate-950 border border-slate-700 text-slate-100"
              >
                <option value="">Independent Sovereign Nation</option>
                {nations
                  .filter((n) => !n.overlordId)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      Vassal of {n.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Color:</span>
              <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="w-8 h-7" />
              <div className="flex gap-1">
                {NATION_COLOR_PALETTE.slice(0, 7).map((hex) => (
                  <button
                    key={hex}
                    onClick={() => setNewColor(hex)}
                    className="w-5 h-5 rounded border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowNewModal(false)} className="px-3 py-1.5 text-xs text-slate-300">
                Cancel
              </button>
              <button
                onClick={() => {
                  onCreateCustomNation({
                    name: newName.trim() || 'Custom Nation',
                    color: newColor,
                    flag: newFlag,
                    overlordId: newOverlord || null,
                  });
                  setShowNewModal(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Create &amp; Select Brush
              </button>
            </div>
          </div>
        </div>
      )}

      {showFlagPicker && (
        <FlagPickerModal
          initialFlag={newFlag}
          onSelect={(f) => {
            setNewFlag(f);
            setShowFlagPicker(false);
          }}
          onClose={() => setShowFlagPicker(false)}
        />
      )}
    </>
  );
};
