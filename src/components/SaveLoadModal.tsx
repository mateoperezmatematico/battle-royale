import React, { useRef, useState } from 'react';
import { Bookmark, Download, FolderOpen, Trash2, Upload, X } from 'lucide-react';
import type { GameState } from '../types/game';
import {
  deleteSlot,
  listSaveSlots,
  loadFromSlot,
  loadLegacySave,
  normalizeLoadedGameState,
  saveToSlot,
  type SaveSlotMeta,
} from '../services/saveService';
import { FlagImage } from './FlagImage';

interface SaveLoadModalProps {
  mode: 'manage' | 'load';
  gameState: GameState | null;
  onLoadState: (state: GameState, msg?: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const SaveLoadModal: React.FC<SaveLoadModalProps> = ({
  mode,
  gameState,
  onLoadState,
  onNotify,
  onClose,
}) => {
  const [slots, setSlots] = useState<(SaveSlotMeta | null)[]>(() => listSaveSlots());
  const [saveName, setSaveName] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const refresh = () => setSlots(listSaveSlots());

  const handleSave = (slotNum: number) => {
    if (!gameState) return;
    try {
      const meta = saveToSlot(slotNum, gameState, saveName);
      setSaveName('');
      refresh();
      onNotify(`Saved to Slot ${slotNum}: ${meta.name}`);
    } catch {
      onNotify('Browser storage full — try deleting an old slot or exporting JSON.');
    }
  };

  const handleLoad = (slotNum: number) => {
    const loaded = loadFromSlot(slotNum);
    if (!loaded) {
      onNotify(`Slot ${slotNum} could not be loaded.`);
      return;
    }
    onLoadState(loaded, `Loaded campaign from Slot ${slotNum}.`);
    onClose();
  };

  const handleDelete = (slotNum: number) => {
    deleteSlot(slotNum);
    refresh();
    onNotify(`Deleted Slot ${slotNum}.`);
  };

  const handleExport = () => {
    if (!gameState) return;
    const blob = new Blob([JSON.stringify(gameState)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sovereign-save-${gameState.scenarioId}-t${gameState.turn}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Exported save file.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as GameState;
        if (!parsed.nations || !parsed.territories || !parsed.playerNationId) {
          throw new Error('Invalid save JSON');
        }
        onLoadState(normalizeLoadedGameState(parsed), `Imported ${file.name}.`);
        onClose();
      } catch {
        onNotify('Could not parse save JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasLegacy = Boolean(loadLegacySave());

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-xl rounded-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-amber-100">
                {mode === 'manage' ? 'Save & Load Campaigns' : 'Load Saved Campaign'}
              </h2>
              <p className="text-xs text-slate-400">5 local slots + JSON export/import</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto">
          {mode === 'manage' && (
            <input
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Optional label for new save..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100"
            />
          )}

          <div className="space-y-2">
            {slots.map((meta, idx) => {
              const slotNum = idx + 1;
              return (
                <div
                  key={slotNum}
                  className="glass-subtle rounded-xl p-3 flex items-center justify-between gap-3 border border-slate-800"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 text-amber-300 text-xs font-bold flex items-center justify-center shrink-0">
                      {slotNum}
                    </div>
                    {meta ? (
                      <>
                        <FlagImage
                          flag={meta.nationFlag}
                          alt={meta.nationName}
                          fallbackColor={meta.nationColor}
                          className="w-9 h-6 rounded object-cover border border-slate-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-100 truncate">{meta.name}</div>
                          <div className="text-[10.5px] text-slate-400 truncate">
                            {meta.scenarioTitle} · {meta.date} (T{meta.turn}) · {meta.savedAt}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 italic">Empty Slot</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {mode === 'manage' && gameState && (
                      <button
                        onClick={() => handleSave(slotNum)}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold"
                      >
                        Save
                      </button>
                    )}
                    {meta && (
                      <>
                        <button
                          onClick={() => handleLoad(slotNum)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center gap-1"
                        >
                          <FolderOpen className="w-3 h-3" />
                          Load
                        </button>
                        <button
                          onClick={() => handleDelete(slotNum)}
                          className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
                          title="Delete slot"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {hasLegacy && (
            <button
              onClick={() => {
                const legacy = loadLegacySave();
                if (legacy) {
                  onLoadState(legacy, 'Loaded previous quick-save.');
                  onClose();
                }
              }}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300"
            >
              Load Legacy Quick-Save (v3)
            </button>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap justify-between gap-2">
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
            {mode === 'manage' && gameState && (
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-200 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            )}
          </div>
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-white/10">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
