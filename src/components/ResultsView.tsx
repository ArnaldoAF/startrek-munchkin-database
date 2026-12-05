import { AlertTriangle, Coins, Gem, Shield, Sparkles, Swords } from "lucide-react";
import {
  formatLabel,
  getCategoryAccent,
  type CardRecord,
  type DisplayMode,
} from "../lib/searchEngine";

interface ResultsViewProps {
  cards: CardRecord[];
  displayMode: DisplayMode;
  onSelectCard: (card: CardRecord) => void;
  onQuickFilter: (token: string) => void;
  page: number;
  pageSize: number;
  showAll: boolean;
  onPageChange: (page: number) => void;
  onToggleShowAll: () => void;
}

function CardStatSummary({ card }: { card: CardRecord }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {card.level !== null && (
        <span className="inline-flex items-center gap-1 rounded-md bg-blue-500/15 px-2 py-0.5 font-semibold text-blue-200 border border-blue-400/30">
          <Swords className="h-3 w-3" />
          Level {card.level}
        </span>
      )}
      {card.bonus !== null && (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-200 border border-amber-400/30">
          <Sparkles className="h-3 w-3" />
          {card.bonus >= 0 ? `+${card.bonus}` : card.bonus} Bonus
        </span>
      )}
      {card.modifier_delta !== null && (
        <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/15 px-2 py-0.5 font-semibold text-purple-200 border border-purple-400/30">
          {card.modifier_delta >= 0 ? `+${card.modifier_delta}` : card.modifier_delta} to Opp.
        </span>
      )}
      {card.treasures !== null && (
        <span className="inline-flex items-center gap-1 rounded-md bg-yellow-500/15 px-2 py-0.5 font-semibold text-yellow-200 border border-yellow-400/30">
          <Gem className="h-3 w-3" />
          {card.treasures} {card.treasures === 1 ? "Treasure" : "Treasures"}
        </span>
      )}
      {card.latinum !== null && (
        <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-0.5 font-semibold text-orange-200 border border-orange-400/30">
          <Coins className="h-3 w-3" />
          {card.latinum === 0 ? "No Value (0)" : `${card.latinum} Latinum`}
        </span>
      )}
    </div>
  );
}

function CardClickableTags({
  card,
  onQuickFilter,
}: {
  card: CardRecord;
  onQuickFilter: (token: string) => void;
}) {
  const accent = getCategoryAccent(card.card_type, card.border_category);
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        type="button"
        onClick={() => onQuickFilter(`deck:${card.deck}`)}
        className="rounded-full bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 border border-slate-700 hover:border-slate-500 transition"
      >
        {formatLabel(card.deck)}
      </button>
      <button
        type="button"
        onClick={() => onQuickFilter(`type:${card.card_type}`)}
        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition hover:brightness-125 ${accent.pill}`}
      >
        {formatLabel(card.card_type)}
      </button>
      {card.slot !== "none" && (
        <button
          type="button"
          onClick={() => onQuickFilter(`slot:${card.slot}`)}
          className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-amber-200 border border-amber-500/30 hover:border-amber-400 transition"
        >
          <Shield className="h-3 w-3" />
          {formatLabel(card.slot)}
        </button>
      )}
      {card.factions.map((f) => (
        <button
          key={f}
          type="button"
          onClick={() => onQuickFilter(`faction:${f}`)}
          className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200 border border-emerald-400/30 hover:border-emerald-300 transition"
        >
          {formatLabel(f)}
        </button>
      ))}
      {card.eras.map((era) => (
        <button
          key={era}
          type="button"
          onClick={() => onQuickFilter(`era:${era}`)}
          className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 border border-violet-400/30 hover:border-violet-300 transition"
        >
          {formatLabel(era)}
        </button>
      ))}
      {card.restrictions.includes("not_federation") && (
        <button
          type="button"
          onClick={() => onQuickFilter("is:not-fed")}
          className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-200 border border-rose-400/30"
        >
          Non-Federation
        </button>
      )}
    </div>
  );
}

export function ResultsView({
  cards,
  displayMode,
  onSelectCard,
  onQuickFilter,
  page,
  pageSize,
  showAll,
  onPageChange,
  onToggleShowAll,
}: ResultsViewProps) {
  if (cards.length === 0) {
    return (
      <div
        data-testid="results-region"
        className="rounded-2xl border border-slate-800 bg-[#0b101b] p-12 text-center"
      >
        <p className="font-display text-2xl font-semibold text-slate-200">
          No matching cards found in Starfleet archives
        </p>
        <p className="mt-2 text-sm text-slate-400">
          Try broadening your syntax query or clearing a filter chip above.
        </p>
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(cards.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visible = showAll
    ? cards
    : cards.slice((safePage - 1) * pageSize, safePage * pageSize);

  const PaginationBar = () =>
    cards.length > pageSize ? (
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <span className="text-xs text-slate-400">
          Showing{" "}
          <strong className="text-slate-200">
            {showAll ? `1–${cards.length}` : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, cards.length)}`}
          </strong>{" "}
          of <strong className="text-slate-200">{cards.length.toLocaleString("en-US")}</strong>
        </span>

        <div className="flex items-center gap-2">
          {!showAll && (
            <>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => onPageChange(safePage - 1)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 hover:border-slate-500"
              >
                Previous
              </button>
              <span className="text-xs font-mono text-slate-400">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => onPageChange(safePage + 1)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 hover:border-slate-500"
              >
                Next
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onToggleShowAll}
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
          >
            {showAll ? `Paginate (${pageSize}/page)` : `Show All (${cards.length})`}
          </button>
        </div>
      </div>
    ) : null;

  return (
    <div data-testid="results-region" className="space-y-4">
      {(displayMode === "images" || displayMode === "small") && (
        <div
          className={
            displayMode === "images"
              ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4"
              : "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5"
          }
        >
          {visible.map((card) => {
            const isWide = card.deck === "character" || card.deck === "space";
            const accent = getCategoryAccent(card.card_type, card.border_category);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectCard(card)}
                aria-label={card.name}
                className={`group relative flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-[#0d1320] text-left transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/60 ring-1 ring-transparent ${accent.ring} ${
                  isWide && displayMode === "images" ? "col-span-2 sm:col-span-2" : ""
                }`}
              >
                <div
                  className={`relative w-full overflow-hidden bg-slate-950 ${
                    isWide ? "aspect-[1797/1122]" : "aspect-[747/1122]"
                  }`}
                >
                  <img
                    src={`/${card.image}`}
                    alt={card.name}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                {displayMode === "images" && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 border-t border-slate-800/70 bg-[#0b101b]">
                    <span className="truncate text-xs font-semibold text-slate-200 group-hover:text-amber-300">
                      {card.name}
                    </span>
                    <span className="shrink-0 text-[10px] font-mono text-slate-400">
                      {card.level !== null
                        ? `L${card.level}`
                        : card.bonus !== null
                        ? `${card.bonus >= 0 ? `+${card.bonus}` : card.bonus}`
                        : formatLabel(card.card_type)}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {displayMode === "full" && (
        <div className="space-y-4">
          {visible.map((card) => {
            const isWide = card.deck === "character" || card.deck === "space";
            return (
              <article
                key={card.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-5 rounded-2xl border border-slate-800/90 bg-[#0c121e] p-4 sm:p-5 shadow-lg shadow-black/30"
              >
                <div className={isWide ? "md:col-span-5" : "md:col-span-3"}>
                  <button
                    type="button"
                    onClick={() => onSelectCard(card)}
                    aria-label={card.name}
                    className="block w-full overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950 hover:ring-2 hover:ring-amber-400/60 transition"
                  >
                    <img
                      src={`/${card.image}`}
                      alt={card.name}
                      loading="lazy"
                      className="w-full h-auto object-contain"
                    />
                  </button>
                </div>

                <div className={`${isWide ? "md:col-span-7" : "md:col-span-9"} flex flex-col justify-between gap-4`}>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectCard(card)}
                          className="font-display text-2xl font-bold tracking-wide text-slate-100 hover:text-amber-300 text-left"
                        >
                          {card.name}
                        </button>
                        {card.header_raw && (
                          <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mt-0.5">
                            {card.header_raw.replace(/\n/g, " · ")}
                          </p>
                        )}
                      </div>
                      <CardStatSummary card={card} />
                    </div>

                    <CardClickableTags card={card} onQuickFilter={onQuickFilter} />

                    {card.rules_text && (
                      <div className="rounded-xl bg-slate-950/70 border border-slate-800/80 p-3.5 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                        {card.rules_text}
                      </div>
                    )}

                    {card.bad_stuff && (
                      <div className="rounded-xl bg-rose-950/30 border border-rose-500/35 p-3.5 text-sm text-rose-100">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300 mb-1">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Bad Stuff
                        </div>
                        <p className="leading-relaxed">{card.bad_stuff}</p>
                      </div>
                    )}

                    {card.flavor_text && (
                      <p className="text-sm italic text-slate-400 border-l-2 border-amber-500/40 pl-3">
                        "{card.flavor_text}"
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-2 border-t border-slate-800/60">
                    <span>{card.source_file}</span>
                    <button
                      type="button"
                      onClick={() => onSelectCard(card)}
                      className="text-sky-400 hover:text-sky-300 font-sans font-medium text-xs"
                    >
                      Inspect Card →
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {displayMode === "list" && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0c121e]">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#101829] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Name</th>
                <th className="px-3 py-3">Deck</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Slot</th>
                <th className="px-3 py-3">Stats</th>
                <th className="px-3 py-3">Faction / Era</th>
                <th className="px-4 py-3">Rules Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {visible.map((card) => {
                const accent = getCategoryAccent(card.card_type, card.border_category);
                return (
                  <tr
                    key={card.id}
                    onClick={() => onSelectCard(card)}
                    className="hover:bg-slate-800/40 cursor-pointer transition"
                  >
                    <td className="px-4 py-2.5 font-semibold text-slate-100 whitespace-nowrap">
                      {card.name}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-400 whitespace-nowrap">
                      {formatLabel(card.deck)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium border ${accent.pill}`}>
                        {formatLabel(card.card_type)}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-300 whitespace-nowrap">
                      {card.slot !== "none" ? formatLabel(card.slot) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-mono text-amber-300 whitespace-nowrap">
                      {[
                        card.level !== null ? `L${card.level}` : null,
                        card.bonus !== null ? `${card.bonus >= 0 ? `+${card.bonus}` : card.bonus}` : null,
                        card.treasures !== null ? `${card.treasures}T` : null,
                        card.latinum !== null ? `${card.latinum}GP` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-300 whitespace-nowrap">
                      {[...card.factions.map(formatLabel), ...card.eras.map(formatLabel)].join(", ") || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-400 max-w-md truncate">
                      {card.rules_text || card.bad_stuff || card.flavor_text || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {displayMode === "text" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visible.map((card) => (
            <article
              key={card.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800/90 bg-[#0c121e] p-4 hover:border-slate-700 transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCard(card)}
                    className="font-display text-xl font-bold text-slate-100 hover:text-amber-300 text-left"
                  >
                    {card.name}
                  </button>
                  <span className="shrink-0 text-[11px] font-mono text-slate-400">
                    {card.header_raw.replace(/\n/g, " · ") || formatLabel(card.card_type)}
                  </span>
                </div>

                <CardClickableTags card={card} onQuickFilter={onQuickFilter} />
                <CardStatSummary card={card} />

                {card.rules_text && (
                  <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                    {card.rules_text}
                  </p>
                )}

                {card.bad_stuff && (
                  <p className="text-sm text-rose-200 bg-rose-950/25 border border-rose-500/30 rounded-lg px-3 py-2">
                    <strong className="text-rose-300 uppercase text-xs tracking-wider mr-1.5">Bad Stuff:</strong>
                    {card.bad_stuff}
                  </p>
                )}

                {card.flavor_text && (
                  <p className="text-xs italic text-slate-400">"{card.flavor_text}"</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <PaginationBar />
    </div>
  );
}
