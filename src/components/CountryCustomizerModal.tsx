import React, { useState } from 'react';
import { Check, Crown, Flag, Palette, Shield, Sparkles, X } from 'lucide-react';
import type {
  FlagSpec,
  GovernmentId,
  Nation,
  NationCustomizationPatch,
  TraitId,
} from '../types/game';
import { GOVERNMENTS, NATION_COLOR_PALETTE, TRAITS } from '../data/governments';
import { flagSpecToLabel } from '../services/flagService';
import { FlagImage } from './FlagImage';
import { FlagPickerModal } from './FlagPickerModal';

interface CountryCustomizerModalProps {
  nation: Nation;
  overlordName?: string;
  onSave: (patch: NationCustomizationPatch) => void;
  onClose: () => void;
}

export const CountryCustomizerModal: React.FC<CountryCustomizerModalProps> = ({
  nation,
  overlordName,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(nation.name);
  const [motto, setMotto] = useState(nation.motto);
  const [color, setColor] = useState(nation.color);
  const [flag, setFlag] = useState<FlagSpec>(nation.flag);
  const [government, setGovernment] = useState<GovernmentId>(nation.government);
  const [traits, setTraits] = useState<TraitId[]>(nation.traits);
  const [syncColorWithOverlord, setSyncColorWithOverlord] = useState(nation.syncColorWithOverlord);
  const [showFlagStudio, setShowFlagStudio] = useState(false);

  const toggleTrait = (tid: TraitId) => {
    setTraits((prev) => {
      if (prev.includes(tid)) return prev.filter((x) => x !== tid);
      if (prev.length >= 2) return [prev[1], tid];
      return [...prev, tid];
    });
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <div className="glass-panel w-full max-w-3xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-amber-400" />
              <div>
                <h2 className="font-display text-lg font-bold text-amber-100">
                  Customize {nation.overlordId ? 'Vassal State' : 'Sovereign Nation'}
                </h2>
                <p className="text-xs text-slate-400">
                  {nation.overlordId && overlordName
                    ? `Vassal subject of ${overlordName}`
                    : 'Personalize flag, map color, government, motto, and traits'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Flag + Identity Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center glass-subtle rounded-xl p-4">
              <div className="sm:col-span-4 flex flex-col items-center gap-2">
                <div className="w-full aspect-[3/2] rounded-lg overflow-hidden border-2 border-amber-500/30 shadow-lg bg-slate-950">
                  <FlagImage flag={flag} alt={name} className="w-full h-full object-contain" fallbackColor={color} />
                </div>
                <button
                  onClick={() => setShowFlagStudio(true)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-semibold transition"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Change Flag (niemela / Designer)
                </button>
                <div className="text-[11px] text-slate-400 truncate max-w-full">{flagSpecToLabel(flag)}</div>
              </div>

              <div className="sm:col-span-8 space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-300">Nation Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300">National Motto</label>
                  <input
                    type="text"
                    value={motto}
                    onChange={(e) => setMotto(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-amber-400" />
                      Map Color
                    </label>
                    {nation.overlordId && (
                      <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={syncColorWithOverlord}
                          onChange={(e) => setSyncColorWithOverlord(e.target.checked)}
                          className="accent-amber-400"
                        />
                        Sync shade with {overlordName ?? 'Overlord'}
                      </label>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {NATION_COLOR_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => {
                          setSyncColorWithOverlord(false);
                          setColor(hex);
                        }}
                        className={`w-6 h-6 rounded-md border transition ${
                          color.toLowerCase() === hex.toLowerCase() && !syncColorWithOverlord
                            ? 'border-white scale-110 ring-2 ring-amber-400/50'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <label className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-950 border border-slate-700 text-xs text-slate-300 cursor-pointer">
                      <span>Custom</span>
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => {
                          setSyncColorWithOverlord(false);
                          setColor(e.target.value);
                        }}
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Government */}
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                Government Structure
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.values(GOVERNMENTS).map((gov) => {
                  const active = government === gov.id;
                  return (
                    <button
                      key={gov.id}
                      onClick={() => setGovernment(gov.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        active
                          ? 'bg-amber-500/15 border-amber-400 text-amber-100'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{gov.name}</span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{gov.tagline}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* National Traits */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  National Doctrines &amp; Traits ({traits.length}/2)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.values(TRAITS).map((tr) => {
                  const active = traits.includes(tr.id);
                  return (
                    <button
                      key={tr.id}
                      onClick={() => toggleTrait(tr.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400 text-emerald-100'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">{tr.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">{tr.badge}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{tr.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex justify-end gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10 transition"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                onSave({
                  name: name.trim() || nation.name,
                  motto,
                  color,
                  flag,
                  government,
                  traits,
                  syncColorWithOverlord,
                });
                onClose();
              }}
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition"
            >
              <Check className="w-4 h-4" />
              Save Nation Changes
            </button>
          </div>
        </div>
      </div>

      {showFlagStudio && (
        <FlagPickerModal
          initialFlag={flag}
          onSelect={(newFlag) => {
            setFlag(newFlag);
            setShowFlagStudio(false);
          }}
          onClose={() => setShowFlagStudio(false)}
        />
      )}
    </>
  );
};
