export interface CardRecord {
  id: string;
  name: string;
  deck: string;
  card_type: string;
  border_category: string;
  slot: string;
  level: number | null;
  bonus: number | null;
  modifier_delta: number | null;
  treasures: number | null;
  latinum: number | null;
  play_timing: string | null;
  alert_condition: string | null;
  is_wandering: boolean;
  is_wormhole: boolean;
  is_oneshot: boolean;
  factions: string[];
  eras: string[];
  restrictions: string[];
  header_raw: string;
  rules_text: string;
  bad_stuff: string;
  flavor_text: string;
  full_text: string;
  char_group: string | null;
  char_side: string | null;
  source_prefix: string | null;
  source_file: string;
  image: string;
  confidence: Record<string, number>;
  warnings: string[];
}

export type DisplayMode = "images" | "small" | "full" | "list" | "text";
export type SortField = "name" | "level" | "bonus" | "treasures" | "latinum" | "deck" | "type";
export type SortDirection = "asc" | "desc";
export type CompareOp = ":" | "=" | ">" | ">=" | "<" | "<=";

export interface SearchFilters {
  name: string;
  text: string;
  badStuff: string;
  flavor: string;
  decks: string[];
  types: string[];
  slots: string[];
  factions: string[];
  eras: string[];
  levelOp: CompareOp;
  levelVal: string;
  bonusOp: CompareOp;
  bonusVal: string;
  treasuresOp: CompareOp;
  treasuresVal: string;
  latinumOp: CompareOp;
  latinumVal: string;
  timing: string;
  isFlags: string[];
  hasFlags: string[];
}

export const EMPTY_FILTERS: SearchFilters = {
  name: "",
  text: "",
  badStuff: "",
  flavor: "",
  decks: [],
  types: [],
  slots: [],
  factions: [],
  eras: [],
  levelOp: ">=",
  levelVal: "",
  bonusOp: ">=",
  bonusVal: "",
  treasuresOp: ">=",
  treasuresVal: "",
  latinumOp: "<=",
  latinumVal: "",
  timing: "",
  isFlags: [],
  hasFlags: [],
};

export interface QueryClause {
  negated: boolean;
  field: string | null;
  op: CompareOp;
  values: string[];
  exact: boolean;
}

export interface ParsedQuery {
  clauses: QueryClause[];
}

const FIELD_ALIASES: Record<string, string> = {
  n: "name",
  name: "name",
  x: "text",
  text: "text",
  r: "rules",
  rules: "rules",
  bs: "badstuff",
  badstuff: "badstuff",
  bad: "badstuff",
  fl: "flavor",
  flavor: "flavor",
  d: "deck",
  deck: "deck",
  t: "type",
  type: "type",
  slot: "slot",
  f: "faction",
  faction: "faction",
  allegiance: "faction",
  s: "era",
  series: "era",
  era: "era",
  l: "level",
  lvl: "level",
  level: "level",
  b: "bonus",
  bonus: "bonus",
  mod: "modifier",
  modifier: "modifier",
  tr: "treasures",
  treasure: "treasures",
  treasures: "treasures",
  gp: "latinum",
  gold: "latinum",
  cost: "latinum",
  latinum: "latinum",
  timing: "timing",
  is: "is",
  has: "has",
  header: "header",
  restriction: "restriction",
};

const VALUE_ALIASES: Record<string, Record<string, string>> = {
  type: {
    opp: "opponent",
    opponents: "opponent",
    mod: "modifier",
    mods: "modifier",
    class: "allegiance",
    item: "equipment",
    equip: "equipment",
    char: "character",
    "one-shot": "oneshot",
  },
  faction: {
    fed: "federation",
    kling: "klingon",
    rom: "romulan",
    card: "cardassian",
    fer: "ferengi",
    dom: "dominion",
    "8472": "species_8472",
    "first-fed": "first_federation",
    mirror: "alliance_mirror",
  },
  slot: {
    "2h": "2hands",
    "two-hands": "2hands",
    body: "armor",
    ship: "ship_mod",
  },
};

function tokenizeQuery(input: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  const s = input.trim();
  while (i < s.length) {
    while (i < s.length && (s[i] === " " || s[i] === "\t" || s[i] === "+")) {
      i++;
    }
    if (i >= s.length) break;
    let buf = "";
    let inQuotes = false;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
        buf += ch;
        i++;
      } else if (!inQuotes && (ch === " " || ch === "\t")) {
        break;
      } else {
        buf += ch;
        i++;
      }
    }
    if (buf) tokens.push(buf);
  }
  return tokens;
}

function splitCommaValues(raw: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out.map((v) => v.replace(/^"(.*)"$/, "$1").toLowerCase());
}

export function parseSearchQuery(query: string): ParsedQuery {
  const tokens = tokenizeQuery(query);
  const clauses: QueryClause[] = [];

  for (let tok of tokens) {
    let negated = false;
    if (tok.startsWith("-") && tok.length > 1) {
      negated = true;
      tok = tok.slice(1);
    }

    let exact = false;
    if (tok.startsWith("!") && tok.length > 1) {
      exact = true;
      tok = tok.slice(1);
    }

    const m = tok.match(/^([a-zA-Z_]+)(>=|<=|[:=><])(.+)$/);
    if (m) {
      const rawField = m[1].toLowerCase();
      const canonical = FIELD_ALIASES[rawField];
      if (canonical) {
        const op = m[2] as CompareOp;
        const values = splitCommaValues(m[3]).map(
          (v) => VALUE_ALIASES[canonical]?.[v] ?? v,
        );
        clauses.push({ negated, field: canonical, op, values, exact });
        continue;
      }
    }

    const cleanVal = tok.replace(/^"(.*)"$/, "$1").toLowerCase();
    if (cleanVal) {
      clauses.push({ negated, field: null, op: ":", values: [cleanVal], exact });
    }
  }

  return { clauses };
}

function matchNumeric(actual: number | null, op: CompareOp, targetRaw: string): boolean {
  const target = Number(targetRaw);
  if (Number.isNaN(target) || actual === null) return false;
  switch (op) {
    case ":":
    case "=":
      return actual === target;
    case ">":
      return actual > target;
    case ">=":
      return actual >= target;
    case "<":
      return actual < target;
    case "<=":
      return actual <= target;
  }
}

function matchText(haystack: string, needle: string, exact: boolean): boolean {
  const h = haystack.toLowerCase();
  if (exact) return h === needle;
  return h.includes(needle);
}

function matchIsFlag(card: CardRecord, flag: string): boolean {
  switch (flag) {
    case "oneshot":
    case "one-shot":
      return card.is_oneshot;
    case "wandering":
      return card.is_wandering;
    case "wormhole":
      return card.is_wormhole;
    case "badstuff":
      return Boolean(card.bad_stuff);
    case "equipment":
      return card.card_type === "equipment";
    case "free":
    case "no-value":
    case "novalue":
      return card.latinum === 0 || card.latinum === null;
    case "side-a":
      return card.char_side === "a";
    case "side-b":
      return card.char_side === "b";
    case "not-fed":
    case "not_federation":
      return card.restrictions.includes("not_federation");
    default:
      return (
        card.card_type.toLowerCase() === flag ||
        card.factions.includes(flag) ||
        card.eras.includes(flag)
      );
  }
}

function matchHasFlag(card: CardRecord, flag: string): boolean {
  switch (flag) {
    case "flavor":
      return Boolean(card.flavor_text);
    case "badstuff":
      return Boolean(card.bad_stuff);
    case "faction":
      return card.factions.length > 0;
    case "era":
      return card.eras.length > 0;
    case "bonus":
      return card.bonus !== null;
    case "latinum":
      return card.latinum !== null;
    case "level":
      return card.level !== null;
    case "restriction":
      return card.restrictions.length > 0;
    case "treasures":
      return card.treasures !== null;
    default:
      return false;
  }
}

function matchesClause(card: CardRecord, clause: QueryClause): boolean {
  const { field, op, values, exact } = clause;
  if (field === null) {
    const q = values[0];
    const combined = `${card.name}\n${card.header_raw}\n${card.rules_text}\n${card.bad_stuff}\n${card.flavor_text}\n${card.factions.join(" ")}\n${card.eras.join(" ")}\n${card.slot}\n${card.card_type}`;
    return matchText(combined, q, exact);
  }

  return values.some((val) => {
    switch (field) {
      case "name":
        return matchText(card.name, val, exact);
      case "text":
        return matchText(`${card.rules_text}\n${card.bad_stuff}\n${card.flavor_text}`, val, exact);
      case "rules":
        return matchText(card.rules_text, val, exact);
      case "badstuff":
        return matchText(card.bad_stuff, val, exact);
      case "flavor":
        return matchText(card.flavor_text, val, exact);
      case "header":
        return matchText(card.header_raw, val, exact);
      case "deck":
        return card.deck.toLowerCase() === val;
      case "type":
        return card.card_type.toLowerCase() === val || card.border_category.toLowerCase() === val;
      case "slot":
        return card.slot.toLowerCase() === val;
      case "faction":
        return card.factions.some((f) => f.toLowerCase() === val);
      case "era":
        return card.eras.some((e) => e.toLowerCase() === val);
      case "restriction":
        return card.restrictions.some((r) => r.toLowerCase().includes(val));
      case "timing":
        return (card.play_timing ?? "").toLowerCase() === val;
      case "level":
        return matchNumeric(card.level, op, val);
      case "bonus":
        return matchNumeric(card.bonus, op, val);
      case "modifier":
        return matchNumeric(card.modifier_delta, op, val);
      case "treasures":
        return matchNumeric(card.treasures, op, val);
      case "latinum":
        return matchNumeric(card.latinum, op, val);
      case "is":
        return matchIsFlag(card, val);
      case "has":
        return matchHasFlag(card, val);
      default:
        return false;
    }
  });
}

export function cardMatchesQuery(card: CardRecord, parsed: ParsedQuery): boolean {
  for (const clause of parsed.clauses) {
    const ok = matchesClause(card, clause);
    if (clause.negated ? ok : !ok) {
      return false;
    }
  }
  return true;
}

export function filterAndSortCards(
  cards: CardRecord[],
  query: string,
  sortField: SortField = "name",
  sortDir: SortDirection = "asc",
): CardRecord[] {
  const parsed = parseSearchQuery(query);
  const filtered = parsed.clauses.length
    ? cards.filter((c) => cardMatchesQuery(c, parsed))
    : [...cards];

  const mult = sortDir === "asc" ? 1 : -1;

  filtered.sort((a, b) => {
    if (sortField === "name" || sortField === "deck" || sortField === "type") {
      const av = sortField === "type" ? a.card_type : a[sortField];
      const bv = sortField === "type" ? b.card_type : b[sortField];
      const cmp = av.localeCompare(bv, undefined, { numeric: true, sensitivity: "base" });
      if (cmp !== 0) return cmp * mult;
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    }

    const an = a[sortField];
    const bn = b[sortField];
    if (an === null && bn === null) return a.name.localeCompare(b.name);
    if (an === null) return 1;
    if (bn === null) return -1;
    if (an !== bn) return (an - bn) * mult;
    return a.name.localeCompare(b.name);
  });

  return filtered;
}

function formatQueryToken(field: string, value: string): string {
  const clean = value.trim();
  if (!clean) return "";
  if (/\s/.test(clean)) {
    return `${field}:"${clean.replace(/"/g, "")}"`;
  }
  return `${field}:${clean}`;
}

export function buildQueryFromFilters(f: SearchFilters): string {
  const parts: string[] = [];
  if (f.name.trim()) parts.push(formatQueryToken("name", f.name));
  if (f.text.trim()) parts.push(formatQueryToken("text", f.text));
  if (f.badStuff.trim()) parts.push(formatQueryToken("badstuff", f.badStuff));
  if (f.flavor.trim()) parts.push(formatQueryToken("flavor", f.flavor));
  if (f.decks.length) parts.push(`deck:${f.decks.join(",")}`);
  if (f.types.length) parts.push(`type:${f.types.join(",")}`);
  if (f.slots.length) parts.push(`slot:${f.slots.join(",")}`);
  if (f.factions.length) parts.push(`faction:${f.factions.join(",")}`);
  if (f.eras.length) parts.push(`era:${f.eras.join(",")}`);
  if (f.levelVal.trim()) parts.push(`level${f.levelOp}${f.levelVal.trim()}`);
  if (f.bonusVal.trim()) parts.push(`bonus${f.bonusOp}${f.bonusVal.trim()}`);
  if (f.treasuresVal.trim()) parts.push(`treasures${f.treasuresOp}${f.treasuresVal.trim()}`);
  if (f.latinumVal.trim()) parts.push(`latinum${f.latinumOp}${f.latinumVal.trim()}`);
  if (f.timing) parts.push(`timing:${f.timing}`);
  if (f.isFlags.length) parts.push(`is:${f.isFlags.join(",")}`);
  if (f.hasFlags.length) parts.push(`has:${f.hasFlags.join(",")}`);
  return parts.join(" ");
}

export interface FacetSummary {
  decks: Array<[string, number]>;
  types: Array<[string, number]>;
  slots: Array<[string, number]>;
  factions: Array<[string, number]>;
  eras: Array<[string, number]>;
}

export function getFacetCounts(cards: CardRecord[]): FacetSummary {
  const inc = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const decks = new Map<string, number>();
  const types = new Map<string, number>();
  const slots = new Map<string, number>();
  const factions = new Map<string, number>();
  const eras = new Map<string, number>();

  for (const c of cards) {
    inc(decks, c.deck);
    inc(types, c.card_type);
    if (c.slot !== "none") inc(slots, c.slot);
    for (const f of c.factions) inc(factions, f);
    for (const e of c.eras) inc(eras, e);
  }

  const sortDesc = (m: Map<string, number>) =>
    Array.from(m.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  return {
    decks: sortDesc(decks),
    types: sortDesc(types),
    slots: sortDesc(slots),
    factions: sortDesc(factions),
    eras: sortDesc(eras),
  };
}

const LABELS: Record<string, string> = {
  // Decks & Types
  door: "Door",
  treasure: "Treasure",
  character: "Captain / Character",
  space: "Space Sector",
  opponent: "Opponent",
  alert: "Red Alert",
  modifier: "Modifier",
  portal: "Portal",
  allegiance: "Allegiance",
  ally: "Ally",
  ship: "Starship",
  equipment: "Equipment",
  oneshot: "One Shot",
  gual: "Go Up a Level",
  special: "Special",
  // Slots
  hand: "1 Hand",
  "2hands": "2 Hands",
  head: "Headgear",
  armor: "Armor",
  feet: "Footgear",
  ship_mod: "Ship Mod",
  none: "No Slot",
  // Eras
  kelvin: "Kelvin Timeline",
  mirror: "Mirror Universe",
  discovery: "Discovery",
  temporal: "Temporal / 32nd C.",
  // Factions
  federation: "Federation",
  klingon: "Klingon",
  romulan: "Romulan",
  borg: "Borg",
  cardassian: "Cardassian",
  ferengi: "Ferengi",
  dominion: "Dominion",
  bajoran: "Bajoran",
  xindi: "Xindi",
  maquis: "Maquis",
  suliban: "Suliban",
  first_federation: "First Federation",
  kazon: "Kazon",
  hirogen: "Hirogen",
  species_8472: "Species 8472",
  gorn: "Gorn",
  alliance_mirror: "Klingon-Cardassian Alliance",
  sona: "Son'a",
  tholian: "Tholian",
  vidiian: "Vidiian",
  terran: "Terran Empire",
  section_31: "Section 31",
  // Timings
  any_time: "Play at Any Time",
  during_combat: "During Any Combat",
  from_hand: "Play With Card From Hand",
};

export function formatLabel(key: string): string {
  if (LABELS[key]) return LABELS[key];
  return key
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function getCategoryAccent(cardType: string, borderCategory?: string): {
  pill: string;
  ring: string;
  dot: string;
} {
  const key = borderCategory || cardType;
  switch (key) {
    case "opponent":
      return {
        pill: "bg-blue-500/15 text-blue-300 border-blue-400/30",
        ring: "hover:ring-blue-400/60",
        dot: "bg-blue-400",
      };
    case "alert":
      return {
        pill: "bg-red-500/15 text-red-300 border-red-400/30",
        ring: "hover:ring-red-400/60",
        dot: "bg-red-400",
      };
    case "modifier":
      return {
        pill: "bg-purple-500/15 text-purple-300 border-purple-400/30",
        ring: "hover:ring-purple-400/60",
        dot: "bg-purple-400",
      };
    case "ally":
      return {
        pill: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
        ring: "hover:ring-emerald-400/60",
        dot: "bg-emerald-400",
      };
    case "ship":
      return {
        pill: "bg-slate-200/15 text-slate-100 border-slate-300/35",
        ring: "hover:ring-slate-300/60",
        dot: "bg-slate-200",
      };
    case "portal":
    case "space":
      return {
        pill: "bg-sky-500/15 text-sky-300 border-sky-400/30",
        ring: "hover:ring-sky-400/60",
        dot: "bg-sky-400",
      };
    case "allegiance":
      return {
        pill: "bg-teal-500/15 text-teal-300 border-teal-400/30",
        ring: "hover:ring-teal-400/60",
        dot: "bg-teal-400",
      };
    case "character":
      return {
        pill: "bg-orange-500/15 text-orange-300 border-orange-400/30",
        ring: "hover:ring-orange-400/60",
        dot: "bg-orange-400",
      };
    default:
      return {
        pill: "bg-amber-500/15 text-amber-300 border-amber-400/30",
        ring: "hover:ring-amber-400/60",
        dot: "bg-amber-400",
      };
  }
}
