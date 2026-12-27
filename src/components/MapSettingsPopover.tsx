import React, { useState } from 'react';
import { Eye, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import type { MapDisplaySettings } from '../types/game';

export const MAP_DISPLAY_PRESETS: Record<
  Exclude<MapDisplaySettings['preset'], 'custom'>,
  { label: string; desc: string; settings: MapDisplaySettings }
> = {
  standard: {
    label: 'Standard',
    desc: 'Balanced borders, capitals & selected sea lanes',
    settings: {
      preset: 'standard',
      provinceBorders: 'crisp',
      showEmpireNames: true,
      showProvinceNames: true,
      showSeaLanes: 'selected',
      showGrid: true,
      mapBadges: 'all',
      oceanStyle: 'maritime',
      showSeaZones: true,
    },
  },
  clean: {
    label: 'Clean Map',
    desc: 'Subtle borders, no grid, fewer badges',
    settings: {
      preset: 'clean',
      provinceBorders: 'subtle',
      showEmpireNames: true,
      showProvinceNames: false,
      showSeaLanes: 'selected',
      showGrid: false,
      mapBadges: 'capitals',
      oceanStyle: 'maritime',
      showSeaZones: true,
    },
  },
  minimal: {
    label: 'Minimal Atlas',
    desc: 'Pure borders & colors, badges only on selection',
    settings: {
      preset: 'minimal',
      provinceBorders: 'subtle',
      showEmpireNames: false,
      showProvinceNames: false,
      showSeaLanes: 'none',
      showGrid: false,
      mapBadges: 'selected-only',
      oceanStyle: 'midnight',
      showSeaZones: false,
    },
  },
  tactical: {
    label: 'Tactical',
    desc: 'Crisp borders, all sea lanes, grid & full labels',
    settings: {
      preset: 'tactical',
      provinceBorders: 'crisp',
      showEmpireNames: true,
      showProvinceNames: true,
      showSeaLanes: 'all',
      showGrid: true,
      mapBadges: 'all',
      oceanStyle: 'maritime',
      showSeaZones: true,
    },
  },
};

export const DEFAULT_MAP_DISPLAY_SETTINGS: MapDisplaySettings = MAP_DISPLAY_PRESETS.standard.settings;

interface MapSettingsPopoverProps {
  settings: MapDisplaySettings;
  onChange: (next: MapDisplaySettings) => void;
}

export const MapSettingsPopover: React.FC<MapSettingsPopoverProps> = ({ settings, onChange }) => {
  const [open, setOpen] = useState(false);

  const isCleanActive = settings.preset === 'clean' || settings.preset === 'minimal';

  const updateField = <K extends keyof MapDisplaySettings>(key: K, value: MapDisplaySettings[K]) => {
    onChange({
      ...settings,
      preset: 'custom',
      [key]: value,
    });
  };

  return (
    <div className="relative flex items-center gap-1">
      {/* One-Click Clean Map Toggle */}
      <button
        onClick={() =>
          onChange(
            isCleanActive
              ? MAP_DISPLAY_PRESETS.standard.settings
              : MAP_DISPLAY_PRESETS.clean.settings
          )
        }
        title="Toggle Clean Map Mode (reduces visual clutter)"
        className={`glass-panel flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
          isCleanActive
            ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
            : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">{isCleanActive ? 'Clean: On' : 'Clean Map'}</span>
      </button>

      {/* Detailed Display Settings Button */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="Map Display Settings"
        className={`glass-panel flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition ${
          open
            ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
            : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Display</span>
      </button>

      {/* Popover Panel */}
      {open && (
        <div className="absolute bottom-11 left-0 z-40 glass-panel rounded-2xl p-3.5 w-80 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-100">
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              Map Visual Settings
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Presets */}
          <div className="grid grid-cols-2 gap-1.5">
            {(['standard', 'clean', 'minimal', 'tactical'] as const).map((pid) => {
              const p = MAP_DISPLAY_PRESETS[pid];
              const active = settings.preset === pid;
              return (
                <button
                  key={pid}
                  onClick={() => onChange(p.settings)}
                  className={`p-2 rounded-xl border text-left transition ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-[11px] font-bold">{p.label}</div>
                  <div className="text-[9.5px] text-slate-400 leading-tight mt-0.5">{p.desc}</div>
                </button>
              );
            })}
          </div>

          {/* Province Borders */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Province Borders</div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'crisp', label: 'Crisp' },
                  { id: 'subtle', label: 'Subtle' },
                  { id: 'zoom-only', label: 'Zoom Only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => updateField('provinceBorders', opt.id)}
                  className={`py-1 rounded-lg text-[11px] font-medium border ${
                    settings.provinceBorders === opt.id
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Flags & Troop Badges */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Flags &amp; Troop Badges
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'capitals', label: 'Capitals' },
                  { id: 'selected-only', label: 'Selected' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => updateField('mapBadges', opt.id)}
                  className={`py-1 rounded-lg text-[11px] font-medium border ${
                    settings.mapBadges === opt.id
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sea Lanes + Ocean Style */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Sea Lanes</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'selected', label: 'Sel' },
                    { id: 'none', label: 'Off' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => updateField('showSeaLanes', opt.id)}
                    className={`py-1 rounded text-[10px] font-medium border ${
                      settings.showSeaLanes === opt.id
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Ocean</div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'maritime', label: 'Blue' },
                    { id: 'midnight', label: 'Slate' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => updateField('oceanStyle', opt.id)}
                    className={`py-1 rounded text-[10px] font-medium border ${
                      settings.oceanStyle === opt.id
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Toggle Pills */}
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800">
            {[
              { key: 'showEmpireNames' as const, label: 'Empire Names' },
              { key: 'showProvinceNames' as const, label: 'Province Names' },
              { key: 'showGrid' as const, label: 'Ocean Grid' },
              { key: 'showSeaZones' as const, label: 'Sea Zones' },
            ].map((tog) => {
              const active = tog.key === 'showSeaZones' ? settings.showSeaZones !== false : Boolean(settings[tog.key]);
              return (
                <button
                  key={tog.key}
                  onClick={() => updateField(tog.key, !active)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tog.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
