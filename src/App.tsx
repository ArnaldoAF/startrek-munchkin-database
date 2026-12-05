import { useEffect, useMemo, useRef, useState } from "react";
import { HelpCircle, Search, Sparkles, X } from "lucide-react";
import rawCards from "../data/cards.json";
import {
  EMPTY_FILTERS,
  buildQueryFromFilters,
  filterAndSortCards,
  getFacetCounts,
  type CardRecord,
  type DisplayMode,
  type SearchFilters,
  type SortDirection,
  type SortField,
} from "./lib/searchEngine";
import { AdvancedSearchPanel } from "./components/AdvancedSearchPanel";
import { ResultsView } from "./components/ResultsView";
import { CardDetailModal } from "./components/CardDetailModal";
import { SyntaxHelpModal } from "./components/SyntaxHelpModal";

const ALL_CARDS = rawCards as CardRecord[];

const PRESET_QUERIES = [
  { label: "High-Level Opponents", query: "t:opponent level>=15" },
  { label: "Borg Cards", query: "faction:borg" },
  { label: "2-Handed Weapons", query: "slot:2hands" },
  { label: "One Shots", query: "is:oneshot" },
  { label: "Kelvin Timeline", query: "era:kelvin" },
  { label: "Captains", query: "t:character is:side-a" },
  { label: "Space Sectors", query: "t:space" },
];

const VALID_VIEWS = new Set<DisplayMode>(["images", "small", "full", "list", "text"]);
const VALID_SORTS = new Set<SortField>(["name", "level", "bonus", "treasures", "latinum", "deck", "type"]);

function readInitialUrlState() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get("q") ?? "";
  const vRaw = params.get("view") as DisplayMode | null;
  const sRaw = params.get("sort") as SortField | null;
  const dRaw = params.get("dir") as SortDirection | null;
  const cardId = params.get("card");

  return {
    query: q,
    displayMode: vRaw && VALID_VIEWS.has(vRaw) ? vRaw : "images",
    sortField: sRaw && VALID_SORTS.has(sRaw) ? sRaw : "name",
    sortDir: dRaw === "desc" ? ("desc" as SortDirection) : ("asc" as SortDirection),
    selectedCard: cardId ? ALL_CARDS.find((c) => c.id === cardId) ?? null : null,
  };
}

export default function App() {
  const initial = useMemo(readInitialUrlState, []);
  const [query, setQuery] = useState(initial.query);
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [displayMode, setDisplayMode] = useState<DisplayMode>(initial.displayMode);
  const [sortField, setSortField] = useState<SortField>(initial.sortField);
  const [sortDir, setSortDir] = useState<SortDirection>(initial.sortDir);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [selectedCard, setSelectedCard] = useState<CardRecord | null>(initial.selectedCard);
  const [syntaxOpen, setSyntaxOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const facets = useMemo(() => getFacetCounts(ALL_CARDS), []);
  const filteredCards = useMemo(
    () => filterAndSortCards(ALL_CARDS, query, sortField, sortDir),
    [query, sortField, sortDir],
  );

  // Sync URL query params for shareable links
  useEffect(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (displayMode !== "images") params.set("view", displayMode);
    if (sortField !== "name") params.set("sort", sortField);
    if (sortDir !== "asc") params.set("dir", sortDir);
    if (selectedCard) params.set("card", selectedCard.id);
    const qs = params.toString();
    const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, "", target);
  }, [query, displayMode, sortField, sortDir, selectedCard]);

  // '/' keyboard shortcut focuses the search bar
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName ?? "")
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  const handleFiltersChange = (next: SearchFilters) => {
    setFilters(next);
    setQuery(buildQueryFromFilters(next));
    setPage(1);
  };

  const handleQueryInputChange = (val: string) => {
    setQuery(val);
    setPage(1);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setQuery("");
    setSortField("name");
    setSortDir("asc");
    setPage(1);
    setShowAll(false);
  };

  const handleQuickFilter = (token: string) => {
    setQuery((prev) => {
      const existing = prev.trim().split(/\s+/).filter(Boolean);
      if (existing.includes(token)) return prev;
      return [...existing, token].join(" ");
    });
    setPage(1);
  };

  const handleCopyShareUrl = () => {
    navigator.clipboard?.writeText(window.location.href);
  };

  const selectedIndex = selectedCard
    ? filteredCards.findIndex((c) => c.id === selectedCard.id)
    : -1;

  return (
    <div className="min-h-screen bg-[#070a11] text-slate-100 flex flex-col">
      {/* LCARS Header & Command Search Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#080d17]/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3.5">
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-5">
            <div className="flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-3 text-left group"
              >
                <div className="flex flex-col gap-1">
                  <span className="h-2.5 w-8 rounded-r-full bg-amber-400 group-hover:w-10 transition-all" />
                  <span className="h-1.5 w-5 rounded-r-full bg-sky-400" />
                </div>
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-wider uppercase text-slate-100 leading-none">
                    Star Trek Munchkin <span className="text-amber-400">DB</span>
                  </h1>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {ALL_CARDS.length.toLocaleString("en-US")} Cards Indexed
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSyntaxOpen(true)}
                className="md:hidden inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300"
              >
                <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
                Syntax
              </button>
            </div>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-400" />
              <input
                ref={searchInputRef}
                type="search"
                role="searchbox"
                aria-label="Card search query"
                value={query}
                onChange={(e) => handleQueryInputChange(e.target.value)}
                placeholder='Search cards or syntax (e.g. t:opponent level>=10 faction:borg bs:"ship")  — press /'
                className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 pl-10 pr-24 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/20"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {query && (
                  <button
                    type="button"
                    onClick={() => handleQueryInputChange("")}
                    aria-label="Clear search"
                    className="rounded-md p-1 text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSyntaxOpen(true)}
                  className="hidden md:inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-amber-400/50 hover:text-amber-200 transition"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-amber-400" />
                  Syntax
                </button>
              </div>
            </div>
          </div>

          {/* Preset Quick Queries */}
          <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
              <Sparkles className="h-3 w-3 text-amber-400" />
              Quick:
            </span>
            {PRESET_QUERIES.map((p) => (
              <button
                key={p.query}
                type="button"
                onClick={() => {
                  setQuery(p.query);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium border transition ${
                  query.trim() === p.query
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/50"
                    : "bg-slate-900/80 text-slate-400 border-slate-800 hover:border-slate-600 hover:text-slate-200"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-5 space-y-5">
        <AdvancedSearchPanel
          filters={filters}
          facets={facets}
          displayMode={displayMode}
          sortField={sortField}
          sortDir={sortDir}
          isOpen={filtersOpen}
          onToggleOpen={() => setFiltersOpen((o) => !o)}
          onFiltersChange={handleFiltersChange}
          onDisplayModeChange={setDisplayMode}
          onSortFieldChange={setSortField}
          onSortDirToggle={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
          onReset={handleReset}
          onCopyShareUrl={handleCopyShareUrl}
          activeQuery={query}
        />

        {/* Result Count Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <p className="text-sm text-slate-300">
            <strong className="font-display text-lg text-amber-300">
              {filteredCards.length.toLocaleString("en-US")}
            </strong>{" "}
            {filteredCards.length === 1 ? "card" : "cards"} matching
            {query.trim() ? (
              <span className="ml-1.5 font-mono text-xs text-slate-400">
                [{query.trim()}]
              </span>
            ) : (
              <span className="ml-1 text-slate-500">(showing full archive)</span>
            )}
          </p>
        </div>

        <ResultsView
          cards={filteredCards}
          displayMode={displayMode}
          onSelectCard={setSelectedCard}
          onQuickFilter={handleQuickFilter}
          page={page}
          pageSize={48}
          showAll={showAll}
          onPageChange={setPage}
          onToggleShowAll={() => setShowAll((v) => !v)}
        />
      </main>

      <CardDetailModal
        card={selectedCard}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredCards.length - 1}
        onClose={() => setSelectedCard(null)}
        onPrev={() => selectedIndex > 0 && setSelectedCard(filteredCards[selectedIndex - 1])}
        onNext={() =>
          selectedIndex >= 0 &&
          selectedIndex < filteredCards.length - 1 &&
          setSelectedCard(filteredCards[selectedIndex + 1])
        }
        onQuickFilter={handleQuickFilter}
      />

      <SyntaxHelpModal
        isOpen={syntaxOpen}
        onClose={() => setSyntaxOpen(false)}
        onApplyExample={(ex) => {
          setQuery(ex);
          setPage(1);
        }}
      />
    </div>
  );
}
