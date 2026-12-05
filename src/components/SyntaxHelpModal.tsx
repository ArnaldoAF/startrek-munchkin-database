import { X } from "lucide-react";

interface SyntaxHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyExample: (query: string) => void;
}

const SYNTAX_ROWS = [
  { tag: "name: / n:", desc: "Card title", ex: 'name:"NCC-1701"' },
  { tag: "text: / x:", desc: "Search rules, Bad Stuff, and flavor text", ex: 'text:"no starship"' },
  { tag: "badstuff: / bs:", desc: "Search only Opponent Bad Stuff penalties", ex: 'bs:"dead"' },
  { tag: "flavor: / fl:", desc: "Search flavor quotes", ex: 'flavor:"resistance"' },
  { tag: "deck: / d:", desc: "door, treasure, character, space", ex: "deck:door" },
  { tag: "type: / t:", desc: "opponent, alert, modifier, portal, allegiance, ally, ship, equipment, oneshot, gual, space, character", ex: "t:opponent,modifier" },
  { tag: "slot:", desc: "hand, 2hands, head, armor, feet, ship_mod", ex: "slot:2hands" },
  { tag: "faction: / f:", desc: "federation, klingon, romulan, borg, cardassian, dominion, ferengi, xindi...", ex: "f:federation,klingon" },
  { tag: "era: / s:", desc: "kelvin, mirror, discovery, temporal", ex: "era:kelvin" },
  { tag: "level: / lvl:", desc: "Opponent Level with :, =, >, >=, <, <=", ex: "level>=15" },
  { tag: "bonus: / b:", desc: "Equipment or Ally bonus", ex: "bonus>=3" },
  { tag: "treasures: / tr:", desc: "Opponent treasure reward count", ex: "tr>=3" },
  { tag: "latinum: / gp:", desc: "Treasure latinum value (0 = No Value)", ex: "gp<=300" },
  { tag: "is: / has:", desc: "is:oneshot, is:wandering, is:wormhole, is:free, is:not-fed, has:badstuff, has:flavor", ex: "is:oneshot -gp:0" },
];

export function SyntaxHelpModal({ isOpen, onClose, onApplyExample }: SyntaxHelpModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search syntax reference"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0b101b] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0f1727] px-5 py-3.5">
          <h2 className="font-display text-2xl font-bold text-amber-300">
            Search Syntax Reference
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close syntax guide"
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="font-mono font-semibold text-amber-300">Space = AND</div>
              <div className="text-slate-400 mt-1">All terms must match: <code className="text-slate-200">t:opp level&gt;=10</code></div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="font-mono font-semibold text-sky-300">Comma = OR</div>
              <div className="text-slate-400 mt-1">Match any value: <code className="text-slate-200">f:borg,klingon</code></div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="font-mono font-semibold text-rose-300">Hyphen = NOT</div>
              <div className="text-slate-400 mt-1">Exclude matches: <code className="text-slate-200">t:item -f:borg</code></div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-3.5 py-2.5">Filter</th>
                  <th className="px-3.5 py-2.5">Matches</th>
                  <th className="px-3.5 py-2.5">Try Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {SYNTAX_ROWS.map((row) => (
                  <tr key={row.tag} className="hover:bg-slate-900/40">
                    <td className="px-3.5 py-2 font-mono text-amber-300 whitespace-nowrap">{row.tag}</td>
                    <td className="px-3.5 py-2 text-slate-300">{row.desc}</td>
                    <td className="px-3.5 py-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          onApplyExample(row.ex);
                          onClose();
                        }}
                        className="rounded-md bg-slate-900 px-2 py-1 font-mono text-sky-300 border border-slate-700 hover:border-sky-400"
                      >
                        {row.ex}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
