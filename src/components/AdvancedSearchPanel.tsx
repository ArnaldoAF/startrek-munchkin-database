import { useState } from "react";
import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Filter,
  Grid2X2,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Rows3,
  FileText,
} from "lucide-react";
import {
  formatLabel,
  type CompareOp,
  type DisplayMode,
  type FacetSummary,
  type SearchFilters,
  type SortDirection,
  type SortField,
} from "../lib/searchEngine";

interface AdvancedSearchPanelProps {
  filters: SearchFilters;
  facets: FacetSummary;
  displayMode: DisplayMode;
  sortField: SortField;
  sortDir: SortDirection;
  isOpen: boolean;
  onToggleOpen: () => void;
  onFiltersChange: (next: SearchFilters) => void;
  onDisplayModeChange: (mode: DisplayMode) => void;
  onSortFieldChange: (field: SortField) => void;
  onSortDirToggle: () => void;
  onReset: () => void;
  onCopyShareUrl: () => void;
  activeQuery: string;
}

const COMPARE_OPS: CompareOp[] = [">=", "<=", "=", ">", "<"];

const IS_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "oneshot", label: "One Shot" },
  { id: "wandering", label: "Wandering Opp." },
  { id: "wormhole", label: "Wormhole" },
  { id: "not-fed", label: "Non-Federation" },
  { id: "free", label: "0 / No Value" },
  { id: "side-a", label: "Captain Side A" },
  { id: "side-b", label: "Captain Side B" },
];

const HAS_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "badstuff", label: "Has Bad Stuff" },
  { id: "flavor", label: "Has Flavor Quote" },
  { id: "faction", label: "Has Faction Icon" },
  { id: "era", label: "Has Series / Era Icon" },
];

const DISPLAY_OPTIONS: Array<{ id: DisplayMode; label: string; icon: typeof Grid2X2 }> = [
  { id: "images", label: "Images", icon: LayoutGrid },
  { id: "small", label: "Small", icon: Grid2X2 },
  { id: "full", label: "Full", icon: Rows3 },
  { id: "list", label: "List", icon: LayoutList },
  { id: "text", label: "Text", icon: FileText },
];

function toggleItem(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function AdvancedSearchPanel({
  filters,
  facets,
  displayMode,
  sortField,
  sortDir,
  isOpen,
  onToggleOpen,
  onFiltersChange,
  onDisplayModeChange,
  onSortFieldChange,
  onSortDirToggle,
  onReset,
  onCopyShareUrl,
  activeQuery,
}: AdvancedSearchPanelProps) {
  const [showAllFactions, setShowAllFactions] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const visibleFactions = showAllFactions ? facets.factions : facets.factions.slice(0, 10);

  const handleCopy = () => {
    onCopyShareUrl();
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <section
      data-testid="advanced-filters"
      aria-label="Advanced card search filters"
      className="rounded-2xl border border-slate-800/90 bg-[#0c121e]/95 shadow-xl shadow-black/40 overflow-hidden"
    >
      {/* LCARS Control Strip: Display Mode, Sort & Panel Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0f1727] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleOpen}
            className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300 border border-amber-400/35 hover:bg-amber-500/25 transition"
          >
            <Filter className="h-3.5 w-3.5" />
            Advanced Filters
            {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          <div className="h-5 w-px bg-slate-800 hidden sm:block" />

          <div className="flex flex-wrap max-w-full items-center gap-1 rounded-xl bg-slate-950/70 p-1 border border-slate-800" role="group" aria-label="Display mode">
            {DISPLAY_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = displayMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onDisplayModeChange(opt.id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-sky-500/20 text-sky-200 border border-sky-400/40 shadow-sm"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs text-slate-400">
            <span>Sort</span>
            <select
              aria-label="Sort by"
              value={sortField}
              onChange={(e) => onSortFieldChange(e.target.value as SortField)}
              className="rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="name">Name</option>
              <option value="level">Opponent Level</option>
              <option value="bonus">Item / Ally Bonus</option>
              <option value="treasures">Treasures</option>
              <option value="latinum">Latinum Value</option>
              <option value="deck">Deck</option>
              <option value="type">Card Type</option>
            </select>
          </label>

          <button
            type="button"
            onClick={onSortDirToggle}
            title={`Toggle sort direction (${sortDir})`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white transition"
          >
            <ArrowDownUp className="h-3.5 w-3.5 text-amber-400" />
            <span>{sortDir === "asc" ? "Asc" : "Desc"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-sky-400/50 hover:text-sky-200 transition"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedLink ? "Copied!" : "Share"}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Expandable Form Grid (modeled on PkmnCards + Limitless Advanced) */}
      {isOpen && (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Row 1: Text Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="adv-name" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Card Name <span className="font-mono text-slate-500">(name:)</span>
              </label>
              <input
                id="adv-name"
                type="text"
                value={filters.name}
                onChange={(e) => onFiltersChange({ ...filters, name: e.target.value })}
                placeholder="Enterprise, Kirk, Borg..."
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adv-text" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Card Text <span className="font-mono text-slate-500">(text:)</span>
              </label>
              <input
                id="adv-text"
                type="text"
                value={filters.text}
                onChange={(e) => onFiltersChange({ ...filters, text: e.target.value })}
                placeholder="no starship, avoid battle..."
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adv-badstuff" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Bad Stuff <span className="font-mono text-slate-500">(bs:)</span>
              </label>
              <input
                id="adv-badstuff"
                type="text"
                value={filters.badStuff}
                onChange={(e) => onFiltersChange({ ...filters, badStuff: e.target.value })}
                placeholder="dead, discard, lose a level..."
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="adv-flavor" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Flavor Quote <span className="font-mono text-slate-500">(flavor:)</span>
              </label>
              <input
                id="adv-flavor"
                type="text"
                value={filters.flavor}
                onChange={(e) => onFiltersChange({ ...filters, flavor: e.target.value })}
                placeholder="make it so, resistance..."
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Deck & Card Type */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Deck <span className="font-mono text-slate-500">(deck:)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {facets.decks.map(([deck, count]) => {
                  const active = filters.decks.includes(deck);
                  return (
                    <button
                      key={deck}
                      type="button"
                      onClick={() => onFiltersChange({ ...filters, decks: toggleItem(filters.decks, deck) })}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
                        active
                          ? "bg-amber-500/20 text-amber-200 border-amber-400/60"
                          : "bg-slate-900/90 text-slate-300 border-slate-700/70 hover:border-slate-500"
                      }`}
                    >
                      <span>{formatLabel(deck)}</span>
                      <span className="text-[10px] font-mono opacity-65">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-8">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Card Type <span className="font-mono text-slate-500">(type:)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {facets.types.map(([type, count]) => {
                  const active = filters.types.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onFiltersChange({ ...filters, types: toggleItem(filters.types, type) })}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
                        active
                          ? "bg-sky-500/20 text-sky-200 border-sky-400/60"
                          : "bg-slate-900/90 text-slate-300 border-slate-700/70 hover:border-slate-500"
                      }`}
                    >
                      <span>{formatLabel(type)}</span>
                      <span className="text-[10px] font-mono opacity-65">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 3: Equipment Slot & Series / Era */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Equipment Slot <span className="font-mono text-slate-500">(slot:)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {facets.slots.map(([slot, count]) => {
                  const active = filters.slots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => onFiltersChange({ ...filters, slots: toggleItem(filters.slots, slot) })}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
                        active
                          ? "bg-amber-500/20 text-amber-200 border-amber-400/60"
                          : "bg-slate-900/90 text-slate-300 border-slate-700/70 hover:border-slate-500"
                      }`}
                    >
                      <span>{formatLabel(slot)}</span>
                      <span className="text-[10px] font-mono opacity-65">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Timeline / Series Badge <span className="font-mono text-slate-500">(era:)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {facets.eras.map(([era, count]) => {
                  const active = filters.eras.includes(era);
                  return (
                    <button
                      key={era}
                      type="button"
                      onClick={() => onFiltersChange({ ...filters, eras: toggleItem(filters.eras, era) })}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
                        active
                          ? "bg-violet-500/20 text-violet-200 border-violet-400/60"
                          : "bg-slate-900/90 text-slate-300 border-slate-700/70 hover:border-slate-500"
                      }`}
                    >
                      <span>{formatLabel(era)}</span>
                      <span className="text-[10px] font-mono opacity-65">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 4: Factions / Allegiances */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Faction / Emblem <span className="font-mono text-slate-500">(faction:)</span>
              </span>
              {facets.factions.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllFactions((v) => !v)}
                  className="text-xs font-medium text-sky-400 hover:text-sky-300"
                >
                  {showAllFactions ? "Show top 10" : `Show all ${facets.factions.length} factions`}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {visibleFactions.map(([faction, count]) => {
                const active = filters.factions.includes(faction);
                return (
                  <button
                    key={faction}
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, factions: toggleItem(filters.factions, faction) })}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border transition ${
                      active
                        ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60"
                        : "bg-slate-900/90 text-slate-300 border-slate-700/70 hover:border-slate-500"
                    }`}
                  >
                    <span>{formatLabel(faction)}</span>
                    <span className="text-[10px] font-mono opacity-65">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 5: Numeric Stats + Timing + Special Traits */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 pt-2 border-t border-slate-800/70">
            <div>
              <label htmlFor="adv-level" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Level <span className="font-mono text-slate-500">(lvl:)</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  aria-label="Level operator"
                  value={filters.levelOp}
                  onChange={(e) => onFiltersChange({ ...filters, levelOp: e.target.value as CompareOp })}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-mono text-slate-200"
                >
                  {COMPARE_OPS.map((op) => (
                    <option key={op} value={op}>{op}</option>
                  ))}
                </select>
                <input
                  id="adv-level"
                  type="number"
                  value={filters.levelVal}
                  onChange={(e) => onFiltersChange({ ...filters, levelVal: e.target.value })}
                  placeholder="1..25"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adv-bonus" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Bonus <span className="font-mono text-slate-500">(bonus:)</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  aria-label="Bonus operator"
                  value={filters.bonusOp}
                  onChange={(e) => onFiltersChange({ ...filters, bonusOp: e.target.value as CompareOp })}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-mono text-slate-200"
                >
                  {COMPARE_OPS.map((op) => (
                    <option key={op} value={op}>{op}</option>
                  ))}
                </select>
                <input
                  id="adv-bonus"
                  type="number"
                  value={filters.bonusVal}
                  onChange={(e) => onFiltersChange({ ...filters, bonusVal: e.target.value })}
                  placeholder="-1..+5"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adv-treasures" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Treasures <span className="font-mono text-slate-500">(tr:)</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  aria-label="Treasures operator"
                  value={filters.treasuresOp}
                  onChange={(e) => onFiltersChange({ ...filters, treasuresOp: e.target.value as CompareOp })}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-mono text-slate-200"
                >
                  {COMPARE_OPS.map((op) => (
                    <option key={op} value={op}>{op}</option>
                  ))}
                </select>
                <input
                  id="adv-treasures"
                  type="number"
                  value={filters.treasuresVal}
                  onChange={(e) => onFiltersChange({ ...filters, treasuresVal: e.target.value })}
                  placeholder="1..5"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adv-latinum" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Latinum <span className="font-mono text-slate-500">(gp:)</span>
              </label>
              <div className="flex gap-1.5">
                <select
                  aria-label="Latinum operator"
                  value={filters.latinumOp}
                  onChange={(e) => onFiltersChange({ ...filters, latinumOp: e.target.value as CompareOp })}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-mono text-slate-200"
                >
                  {COMPARE_OPS.map((op) => (
                    <option key={op} value={op}>{op}</option>
                  ))}
                </select>
                <input
                  id="adv-latinum"
                  type="number"
                  step={100}
                  value={filters.latinumVal}
                  onChange={(e) => onFiltersChange({ ...filters, latinumVal: e.target.value })}
                  placeholder="0..1000"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="adv-timing" className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Play Timing <span className="font-mono text-slate-500">(timing:)</span>
              </label>
              <select
                id="adv-timing"
                value={filters.timing}
                onChange={(e) => onFiltersChange({ ...filters, timing: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
              >
                <option value="">Any Timing</option>
                <option value="any_time">Play at Any Time</option>
                <option value="during_combat">Play During Any Combat</option>
                <option value="from_hand">Play With Card From Hand</option>
              </select>
            </div>
          </div>

          {/* Row 6: Special is:/has: flags + live syntax preview */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
            <div className="flex flex-wrap gap-1.5">
              {IS_OPTIONS.map((opt) => {
                const active = filters.isFlags.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, isFlags: toggleItem(filters.isFlags, opt.id) })}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium border transition ${
                      active
                        ? "bg-amber-500/20 text-amber-200 border-amber-400/50"
                        : "bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {HAS_OPTIONS.map((opt) => {
                const active = filters.hasFlags.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onFiltersChange({ ...filters, hasFlags: toggleItem(filters.hasFlags, opt.id) })}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium border transition ${
                      active
                        ? "bg-sky-500/20 text-sky-200 border-sky-400/50"
                        : "bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {activeQuery && (
              <div className="text-[11px] font-mono text-slate-400 bg-slate-950/90 border border-slate-800 rounded-lg px-2.5 py-1 max-w-full truncate">
                <span className="text-amber-400 mr-1.5">QUERY:</span>
                {activeQuery}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
