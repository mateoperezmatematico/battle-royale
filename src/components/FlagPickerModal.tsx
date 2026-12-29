import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Globe,
  Palette,
  Search,
  Shuffle,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { CustomFlagConfig, FlagSpec } from '../types/game';
import {
  CUSTOM_EMBLEM_OPTIONS,
  CUSTOM_LAYOUT_OPTIONS,
  DEFAULT_CUSTOM_FLAG,
  filterFlags,
  getCuratedCatalog,
  loadFullFlagCatalog,
  type FlagCatalogResult,
  type FlagIndexEntry,
} from '../services/flagService';
import { FlagImage } from './FlagImage';

interface FlagPickerModalProps {
  initialFlag: FlagSpec;
  onSelect: (flag: FlagSpec) => void;
  onClose: () => void;
}

const PAGE_SIZE = 48;

const FLAG_COLOR_SWATCHES: { name: string; hex: string }[] = [
  { name: 'all', hex: '' },
  { name: 'red', hex: '#dc2626' },
  { name: 'blue', hex: '#2563eb' },
  { name: 'white', hex: '#f8fafc' },
  { name: 'yellow', hex: '#eab308' },
  { name: 'green', hex: '#16a34a' },
  { name: 'black', hex: '#1e293b' },
  { name: 'orange', hex: '#ea580c' },
  { name: 'purple', hex: '#7c3aed' },
];

const HERALDIC_PALETTES: { name: string; c1: string; c2: string; c3: string; emb: string }[] = [
  { name: 'Imperial Gold & Azure', c1: '#1e3a8a', c2: '#f8fafc', c3: '#b91c1c', emb: '#d4af37' },
  { name: 'Prussian Iron', c1: '#0f172a', c2: '#f8fafc', c3: '#1e293b', emb: '#eab308' },
  { name: 'Byzantine Purple', c1: '#581c87', c2: '#fbbf24', c3: '#7e22ce', emb: '#fef08a' },
  { name: 'Emerald Sultanate', c1: '#065f46', c2: '#f8fafc', c3: '#047857', emb: '#facc15' },
  { name: 'Crimson Vanguard', c1: '#991b1b', c2: '#facc15', c3: '#7f1d1d', emb: '#fef08a' },
  { name: 'Nordic Frost', c1: '#0284c7', c2: '#f8fafc', c3: '#1e3a8a', emb: '#f8fafc' },
];

export const FlagPickerModal: React.FC<FlagPickerModalProps> = ({ initialFlag, onSelect, onClose }) => {
  const [tab, setTab] = useState<'niemela' | 'designer' | 'upload'>(
    initialFlag.kind === 'custom' ? 'designer' : initialFlag.kind === 'url' ? 'upload' : 'niemela'
  );

  // Catalog state
  const [catalog, setCatalog] = useState<FlagCatalogResult>(() => getCuratedCatalog());
  const [loadingLive, setLoadingLive] = useState(true);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [colorFilter, setColorFilter] = useState('all');
  const [featureFilter, setFeatureFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [pickedNiemela, setPickedNiemela] = useState<FlagIndexEntry | null>(null);

  // Custom Flag Designer state
  const [customConfig, setCustomConfig] = useState<CustomFlagConfig>(
    initialFlag.kind === 'custom' ? initialFlag.config : DEFAULT_CUSTOM_FLAG
  );
  const [customFlagName, setCustomFlagName] = useState(
    initialFlag.kind === 'custom' && initialFlag.name ? initialFlag.name : 'Custom Sovereign Banner'
  );

  // Upload / URL state
  const [imageUrl, setImageUrl] = useState(initialFlag.kind === 'url' ? initialFlag.url : '');
  const [imageName, setImageName] = useState(initialFlag.kind === 'url' ? initialFlag.name ?? 'Uploaded Flag' : 'Uploaded Flag');

  useEffect(() => {
    let active = true;
    loadFullFlagCatalog().then((res) => {
      if (!active) return;
      setCatalog(res);
      setLoadingLive(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return filterFlags(catalog.flags, {
      query,
      type: typeFilter,
      region: regionFilter,
      color: colorFilter,
      feature: featureFilter,
    });
  }, [catalog.flags, query, typeFilter, regionFilter, colorFilter, featureFilter]);

  useEffect(() => {
    setPage(0);
  }, [query, typeFilter, regionFilter, colorFilter, featureFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleRandomizeCustom = () => {
    const pal = HERALDIC_PALETTES[Math.floor(Math.random() * HERALDIC_PALETTES.length)];
    const lay = CUSTOM_LAYOUT_OPTIONS[Math.floor(Math.random() * CUSTOM_LAYOUT_OPTIONS.length)].id;
    const emb = CUSTOM_EMBLEM_OPTIONS[Math.floor(Math.random() * CUSTOM_EMBLEM_OPTIONS.length)].id;
    setCustomConfig({
      layout: lay,
      primaryColor: pal.c1,
      secondaryColor: pal.c2,
      tertiaryColor: pal.c3,
      emblem: emb,
      emblemColor: pal.emb,
      emblemScale: 1,
      emblemText: emb === 'text' ? '★' : undefined,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        setImageName(file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-5xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-amber-500/20 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <Flag className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-amber-100 tracking-wide">
                Flag Studio &amp; niemela/flags Vault
              </h2>
              <p className="text-xs text-slate-400">
                Browse {catalog.flags.length.toLocaleString()} flags from{' '}
                <span className="text-amber-300 font-medium">niemela/flags</span>, design a custom vector banner, or upload your own.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-5 pt-3 border-b border-slate-800/80 bg-slate-900/50">
          <button
            onClick={() => setTab('niemela')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition ${
              tab === 'niemela'
                ? 'border-amber-400 text-amber-200 bg-slate-800/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Globe className="w-4 h-4" />
            niemela/flags Library
            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 tabular-nums">
              {loadingLive ? 'Loading...' : catalog.flags.length.toLocaleString()}
            </span>
          </button>
          <button
            onClick={() => setTab('designer')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition ${
              tab === 'designer'
                ? 'border-amber-400 text-amber-200 bg-slate-800/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Palette className="w-4 h-4" />
            Custom Flag Designer
          </button>
          <button
            onClick={() => setTab('upload')}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition ${
              tab === 'upload'
                ? 'border-amber-400 text-amber-200 bg-slate-800/70'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="w-4 h-4" />
            Upload / Image URL
          </button>
        </div>

        {/* Tab Body */}
        {tab === 'niemela' && (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Filters */}
            <div className="p-4 border-b border-slate-800/80 space-y-3 bg-slate-900/30">
              <div className="flex flex-wrap gap-2 items-center">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search 23,600+ countries, historical empires, cities, regions..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-slate-950/80 border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400/70"
                  />
                </div>

                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg bg-slate-950/80 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-amber-400/70"
                >
                  <option value="all">All Regions</option>
                  {catalog.facets.regions.slice(0, 30).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>

                <select
                  value={featureFilter}
                  onChange={(e) => setFeatureFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg bg-slate-950/80 border border-slate-700/80 text-slate-200 focus:outline-none focus:border-amber-400/70"
                >
                  <option value="all">All Symbols &amp; Features</option>
                  {catalog.facets.features.slice(0, 30).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Type pills */}
                <div className="flex flex-wrap gap-1.5">
                  {['all', 'country', 'historical', 'subdivision', 'city', 'ethnic', 'organization'].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTypeFilter(t)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize transition ${
                        typeFilter === t
                          ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                          : 'bg-slate-800/70 text-slate-400 border border-slate-700/60 hover:text-slate-200'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* Color dots */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">Color:</span>
                  {FLAG_COLOR_SWATCHES.map((c) => (
                    <button
                      key={c.name}
                      title={c.name}
                      onClick={() => setColorFilter(c.name)}
                      className={`w-5 h-5 rounded-full border transition flex items-center justify-center ${
                        colorFilter === c.name ? 'border-amber-400 scale-110 ring-2 ring-amber-400/30' : 'border-slate-600'
                      }`}
                      style={{ backgroundColor: c.hex || '#0f172a' }}
                    >
                      {c.name === 'all' && <span className="text-[9px] text-slate-300">All</span>}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {pageItems.map((entry) => {
                const isSelected = pickedNiemela?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    onClick={() => setPickedNiemela(entry)}
                    onDoubleClick={() =>
                      onSelect({ kind: 'niemela', id: entry.id, name: entry.name, rev: entry.rev })
                    }
                    className={`group flex flex-col items-center p-2 rounded-xl border text-left transition ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-400 shadow-lg shadow-amber-500/10'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-600 hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="w-full aspect-[3/2] rounded overflow-hidden bg-slate-950/60 flex items-center justify-center mb-1.5">
                      <FlagImage
                        flag={{ kind: 'niemela', id: entry.id, name: entry.name, rev: entry.rev }}
                        alt={entry.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="w-full text-[11px] font-medium text-slate-200 truncate text-center">
                      {entry.name}
                    </div>
                    <div className="w-full text-[9px] text-slate-500 truncate text-center">
                      {(entry.type ?? []).slice(0, 2).join(' · ') || entry.id}
                    </div>
                  </button>
                );
              })}
              {pageItems.length === 0 && (
                <div className="col-span-full py-12 text-center text-slate-400 text-sm">
                  No flags match your search. Try clearing filters or designing a custom flag!
                </div>
              )}
            </div>

            {/* Footer Pagination & Confirm */}
            <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <button
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="tabular-nums">
                  Page {page + 1} of {totalPages} ({filtered.length.toLocaleString()} matches)
                </span>
                <button
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                {pickedNiemela && (
                  <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-800/80 border border-slate-700">
                    <FlagImage
                      flag={{ kind: 'niemela', id: pickedNiemela.id, rev: pickedNiemela.rev }}
                      className="w-7 h-5 rounded object-contain"
                    />
                    <span className="text-xs font-medium text-slate-200 max-w-[180px] truncate">
                      {pickedNiemela.name}
                    </span>
                  </div>
                )}
                <button
                  disabled={!pickedNiemela}
                  onClick={() =>
                    pickedNiemela &&
                    onSelect({
                      kind: 'niemela',
                      id: pickedNiemela.id,
                      name: pickedNiemela.name,
                      rev: pickedNiemela.rev,
                    })
                  }
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm disabled:opacity-40 transition"
                >
                  <Check className="w-4 h-4" />
                  Apply Selected Flag
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'designer' && (
          <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Preview column */}
            <div className="md:col-span-5 flex flex-col gap-4">
              <div className="glass-subtle rounded-xl p-4 flex flex-col items-center gap-3">
                <div className="w-full aspect-[3/2] rounded-lg overflow-hidden border border-amber-500/30 shadow-xl bg-slate-950">
                  <FlagImage
                    flag={{ kind: 'custom', config: customConfig, name: customFlagName }}
                    alt={customFlagName}
                    className="w-full h-full object-contain"
                  />
                </div>
                <input
                  type="text"
                  value={customFlagName}
                  onChange={(e) => setCustomFlagName(e.target.value)}
                  placeholder="Banner Name"
                  className="w-full px-3 py-1.5 text-sm rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400"
                />
                <div className="flex w-full gap-2">
                  <button
                    onClick={handleRandomizeCustom}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Randomize
                  </button>
                  <button
                    onClick={() =>
                      onSelect({ kind: 'custom', config: customConfig, name: customFlagName || 'Custom Banner' })
                    }
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Use This Flag
                  </button>
                </div>
              </div>

              <div className="glass-subtle rounded-xl p-3 space-y-2">
                <div className="text-xs font-semibold text-slate-300">Heraldic Palettes</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {HERALDIC_PALETTES.map((p) => (
                    <button
                      key={p.name}
                      onClick={() =>
                        setCustomConfig((prev) => ({
                          ...prev,
                          primaryColor: p.c1,
                          secondaryColor: p.c2,
                          tertiaryColor: p.c3,
                          emblemColor: p.emb,
                        }))
                      }
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700/70 text-[11px] text-slate-200"
                    >
                      <span className="flex -space-x-1">
                        <span className="w-3 h-3 rounded-full border border-black/40" style={{ backgroundColor: p.c1 }} />
                        <span className="w-3 h-3 rounded-full border border-black/40" style={{ backgroundColor: p.c2 }} />
                        <span className="w-3 h-3 rounded-full border border-black/40" style={{ backgroundColor: p.c3 }} />
                      </span>
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Controls column */}
            <div className="md:col-span-7 space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Flag Layout</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {CUSTOM_LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setCustomConfig((prev) => ({ ...prev, layout: opt.id }))}
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left transition ${
                        customConfig.layout === opt.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Primary', key: 'primaryColor' as const },
                  { label: 'Secondary', key: 'secondaryColor' as const },
                  { label: 'Tertiary', key: 'tertiaryColor' as const },
                  { label: 'Emblem', key: 'emblemColor' as const },
                ].map((c) => (
                  <label key={c.key} className="glass-subtle rounded-lg p-2.5 flex items-center justify-between gap-2 cursor-pointer">
                    <span className="text-xs text-slate-300">{c.label}</span>
                    <input
                      type="color"
                      value={customConfig[c.key]}
                      onChange={(e) => setCustomConfig((prev) => ({ ...prev, [c.key]: e.target.value }))}
                      className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
                    />
                  </label>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-300">Vector Emblem</span>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>Scale</span>
                    <input
                      type="range"
                      min={0.6}
                      max={1.45}
                      step={0.05}
                      value={customConfig.emblemScale ?? 1}
                      onChange={(e) =>
                        setCustomConfig((prev) => ({ ...prev, emblemScale: parseFloat(e.target.value) }))
                      }
                      className="w-24 accent-amber-400"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {CUSTOM_EMBLEM_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() =>
                        setCustomConfig((prev) => ({
                          ...prev,
                          emblem: opt.id,
                          emblemText:
                            opt.id === 'text' ? (prev.emblemText?.trim() ? prev.emblemText : '桂') : prev.emblemText,
                        }))
                      }
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left transition ${
                        customConfig.emblem === opt.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {customConfig.emblem === 'text' && (
                  <div className="mt-3 glass-subtle rounded-xl p-3 space-y-2 border border-amber-500/30">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-amber-200">Charge Text / Character</label>
                      <span className="text-[10px] text-slate-400">Up to 8 chars</span>
                    </div>
                    <input
                      type="text"
                      maxLength={8}
                      value={customConfig.emblemText ?? ''}
                      onChange={(e) => setCustomConfig((prev) => ({ ...prev, emblemText: e.target.value }))}
                      placeholder="e.g. 桂, 晉, 川, 滇, 魯, SPQR"
                      className="w-full px-3 py-1.5 text-sm rounded-lg bg-slate-950/90 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {['桂', '晉', '川', '滇', '魯', '漢', 'SPQR', '★'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCustomConfig((prev) => ({ ...prev, emblemText: preset }))}
                          className={`px-2.5 py-1 rounded-md text-xs font-bold border transition ${
                            (customConfig.emblemText ?? '') === preset
                              ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'upload' && (
          <div className="flex-1 p-6 flex flex-col items-center justify-center gap-5">
            <div className="w-full max-w-md glass-subtle rounded-xl p-5 space-y-4">
              <div className="w-full aspect-[3/2] rounded-lg overflow-hidden bg-slate-950 border border-slate-700 flex items-center justify-center">
                {imageUrl ? (
                  <img src={imageUrl} alt={imageName} className="w-full h-full object-contain" />
                ) : (
                  <span className="text-xs text-slate-500">Upload an SVG/PNG/WebP or paste an image URL</span>
                )}
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">Upload Local Flag File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="mt-1 block w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
                />
              </label>

              <div>
                <label className="text-xs font-medium text-slate-300">Or Image URL</label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg bg-slate-950/80 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                disabled={!imageUrl.trim()}
                onClick={() => onSelect({ kind: 'url', url: imageUrl.trim(), name: imageName })}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-40 transition"
              >
                Apply Custom Image Flag
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
