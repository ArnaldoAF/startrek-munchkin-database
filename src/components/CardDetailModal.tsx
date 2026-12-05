import { useEffect, useState } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Coins, Copy, Gem, Shield, Sparkles, Swords, X } from "lucide-react";
import { formatLabel, getCategoryAccent, type CardRecord } from "../lib/searchEngine";

interface CardDetailModalProps {
  card: CardRecord | null;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onQuickFilter: (token: string) => void;
}

export function CardDetailModal({
  card,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onQuickFilter,
}: CardDetailModalProps) {
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    if (!card) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && hasPrev) onPrev();
      else if (e.key === "ArrowRight" && hasNext) onNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [card, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!card) return null;

  const isWide = card.deck === "character" || card.deck === "space";
  const accent = getCategoryAccent(card.card_type, card.border_category);

  const handleCopyText = () => {
    const lines = [
      `${card.name} [${formatLabel(card.deck)} · ${formatLabel(card.card_type)}]`,
      card.header_raw ? card.header_raw.replace(/\n/g, " ") : "",
      card.rules_text,
      card.bad_stuff ? `BAD STUFF: ${card.bad_stuff}` : "",
      card.flavor_text ? `"${card.flavor_text}"` : "",
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard?.writeText(lines);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={card.name}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0b101b] shadow-2xl"
      >
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-[#0e1525]/95 px-5 py-3 backdrop-blur">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${accent.dot}`} />
            <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100 truncate">
              {card.name}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrev}
              aria-label="Previous card"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 disabled:opacity-30 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={onNext}
              aria-label="Next card"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 disabled:opacity-30 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail"
              className="ml-1 rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className={`grid grid-cols-1 ${isWide ? "lg:grid-cols-1" : "md:grid-cols-12"} gap-6 p-5 sm:p-6`}>
          <div className={isWide ? "max-w-2xl mx-auto w-full" : "md:col-span-5"}>
            <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950 shadow-lg">
              <img src={`/${card.image}`} alt={card.name} className="w-full h-auto object-contain" />
            </div>
          </div>

          <div className={`${isWide ? "" : "md:col-span-7"} flex flex-col justify-between gap-5`}>
            <div className="space-y-4">
              {card.header_raw && (
                <div className="inline-block rounded-lg bg-slate-900 px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-amber-300 border border-slate-700">
                  {card.header_raw.replace(/\n/g, " · ")}
                </div>
              )}

              {/* Stats Grid */}
              <div className="flex flex-wrap gap-2">
                {card.level !== null && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/15 px-3 py-1.5 text-sm font-semibold text-blue-200 border border-blue-400/30">
                    <Swords className="h-4 w-4" />
                    Level {card.level}
                  </div>
                )}
                {card.bonus !== null && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-sm font-semibold text-amber-200 border border-amber-400/30">
                    <Sparkles className="h-4 w-4" />
                    {card.bonus >= 0 ? `+${card.bonus}` : card.bonus} Bonus
                  </div>
                )}
                {card.treasures !== null && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-500/15 px-3 py-1.5 text-sm font-semibold text-yellow-200 border border-yellow-400/30">
                    <Gem className="h-4 w-4" />
                    {card.treasures} {card.treasures === 1 ? "Treasure" : "Treasures"}
                  </div>
                )}
                {card.latinum !== null && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/15 px-3 py-1.5 text-sm font-semibold text-orange-200 border border-orange-400/30">
                    <Coins className="h-4 w-4" />
                    {card.latinum === 0 ? "No Value (0)" : `${card.latinum} Latinum`}
                  </div>
                )}
              </div>

              {/* Clickable Badges */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onQuickFilter(`deck:${card.deck}`);
                    onClose();
                  }}
                  className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500"
                >
                  Deck: {formatLabel(card.deck)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onQuickFilter(`type:${card.card_type}`);
                    onClose();
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${accent.pill}`}
                >
                  {formatLabel(card.card_type)}
                </button>
                {card.slot !== "none" && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuickFilter(`slot:${card.slot}`);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-amber-200 border border-amber-500/30"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    {formatLabel(card.slot)}
                  </button>
                )}
                {card.factions.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      onQuickFilter(`faction:${f}`);
                      onClose();
                    }}
                    className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200 border border-emerald-400/30"
                  >
                    {formatLabel(f)}
                  </button>
                ))}
                {card.eras.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      onQuickFilter(`era:${e}`);
                      onClose();
                    }}
                    className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-200 border border-violet-400/30"
                  >
                    {formatLabel(e)}
                  </button>
                ))}
              </div>

              {card.rules_text && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                  {card.rules_text}
                </div>
              )}

              {card.bad_stuff && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-4 text-sm text-rose-100">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-300 mb-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Bad Stuff
                  </div>
                  <p className="leading-relaxed">{card.bad_stuff}</p>
                </div>
              )}

              {card.flavor_text && (
                <blockquote className="border-l-2 border-amber-500/50 pl-3.5 text-sm italic text-slate-400">
                  "{card.flavor_text}"
                </blockquote>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-slate-800 text-xs text-slate-500">
              <span className="font-mono">{card.source_file}</span>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
              >
                {copiedText ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedText ? "Copied Text" : "Copy Card Text"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
