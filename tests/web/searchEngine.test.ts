import { describe, expect, it } from "vitest";
import {
  buildQueryFromFilters,
  filterAndSortCards,
  parseSearchQuery,
  type CardRecord,
  type SearchFilters,
} from "../../src/lib/searchEngine";

const SAMPLE_CARDS: CardRecord[] = [
  {
    id: "door-opp-1701a",
    name: "NCC-1701-A",
    deck: "door",
    card_type: "opponent",
    border_category: "opponent",
    slot: "none",
    level: 9,
    bonus: null,
    modifier_delta: null,
    treasures: 2,
    latinum: null,
    play_timing: null,
    alert_condition: null,
    is_wandering: false,
    is_wormhole: false,
    is_oneshot: false,
    factions: ["federation"],
    eras: [],
    restrictions: [],
    header_raw: "LEVEL 9",
    rules_text: "FEDERATION or Kirk may avoid battle and just take treasure (no level). +5 if you have no starship.",
    bad_stuff: "Your starship is destroyed and you lose one level.",
    flavor_text: "My friends, we've come home.",
    full_text: "FEDERATION or Kirk may avoid battle. BAD STUFF: Your starship is destroyed.",
    char_group: null,
    char_side: null,
    source_prefix: "DOOR-OPP",
    source_file: "DOOR/DOOR-OPP-1701a.png",
    image: "cards/door-opp-1701a.webp",
    confidence: { header: 95, title: 95, body: 95, badge: 98 },
    warnings: [],
  },
  {
    id: "door-opp-chang",
    name: "CHANG",
    deck: "door",
    card_type: "opponent",
    border_category: "opponent",
    slot: "none",
    level: 10,
    bonus: null,
    modifier_delta: null,
    treasures: 2,
    latinum: null,
    play_timing: null,
    alert_condition: null,
    is_wandering: false,
    is_wormhole: false,
    is_oneshot: false,
    factions: ["klingon"],
    eras: [],
    restrictions: [],
    header_raw: "LEVEL 10",
    rules_text: "KLINGON may avoid battle and take treasures. -2 against Kirk.",
    bad_stuff: "Discard your Allegiance and your ship.",
    flavor_text: "In space, all warriors are cold warriors.",
    full_text: "KLINGON may avoid battle. BAD STUFF: Discard your Allegiance and your ship.",
    char_group: null,
    char_side: null,
    source_prefix: "DOOR-OPP",
    source_file: "DOOR/DOOR-OPP-chang.png",
    image: "cards/door-opp-chang.webp",
    confidence: { header: 95, title: 95, body: 95, badge: 98 },
    warnings: [],
  },
  {
    id: "treasure-hand-phaser-1b",
    name: "PHASER TYPE-1B",
    deck: "treasure",
    card_type: "equipment",
    border_category: "treasure",
    slot: "hand",
    level: null,
    bonus: 2,
    modifier_delta: null,
    treasures: null,
    latinum: 300,
    play_timing: null,
    alert_condition: null,
    is_wandering: false,
    is_wormhole: false,
    is_oneshot: false,
    factions: [],
    eras: ["kelvin"],
    restrictions: [],
    header_raw: "+2 BONUS",
    rules_text: "+2 against Kelvin Universe Opponents.",
    bad_stuff: "",
    flavor_text: "The barrel is spring activated and flips from stun to kill.",
    full_text: "+2 against Kelvin Universe Opponents.",
    char_group: null,
    char_side: null,
    source_prefix: "TREASURE-HAND",
    source_file: "TREASURE/TREASURE-HAND--phaser-1b.png",
    image: "cards/treasure-hand-phaser-1b.webp",
    confidence: { header: 95, title: 95, body: 95, badge: 98 },
    warnings: [],
  },
  {
    id: "treasure-oneshot-1701j",
    name: "NCC-1701-J",
    deck: "treasure",
    card_type: "oneshot",
    border_category: "treasure",
    slot: "none",
    level: null,
    bonus: null,
    modifier_delta: null,
    treasures: null,
    latinum: 500,
    play_timing: "any_time",
    alert_condition: null,
    is_wandering: false,
    is_wormhole: false,
    is_oneshot: true,
    factions: [],
    eras: ["temporal"],
    restrictions: [],
    header_raw: "PLAY AT ANY TIME",
    rules_text: "+6 against a Temporal Cold War Opponent or steal any time-related item.",
    bad_stuff: "",
    flavor_text: "",
    full_text: "+6 against a Temporal Cold War Opponent or steal any time-related item.",
    char_group: null,
    char_side: null,
    source_prefix: "TREASURE-ONESHOT",
    source_file: "TREASURE/TREASURE-ONESHOT-1701j.png",
    image: "cards/treasure-oneshot-1701j.webp",
    confidence: { header: 95, title: 95, body: 95, badge: 98 },
    warnings: [],
  },
];

describe("parseSearchQuery & filterAndSortCards", () => {
  it("parses typed field filters, numeric comparisons, OR commas, quotes, and negations", () => {
    const parsed = parseSearchQuery('t:opponent level>=10 -faction:federation bs:"allegiance"');
    expect(parsed.clauses.length).toBe(4);

    const results = filterAndSortCards(SAMPLE_CARDS, 't:opponent level>=10 -faction:federation bs:"allegiance"');
    expect(results.map((c) => c.id)).toEqual(["door-opp-chang"]);
  });

  it("supports comma OR lists within a single filter", () => {
    const res = filterAndSortCards(SAMPLE_CARDS, "faction:federation,klingon");
    expect(res.map((c) => c.id)).toEqual(["door-opp-chang", "door-opp-1701a"]);
  });

  it("supports era, slot, latinum comparison, is:, and has: filters", () => {
    expect(filterAndSortCards(SAMPLE_CARDS, "era:kelvin slot:hand bonus>=2").map((c) => c.id)).toEqual([
      "treasure-hand-phaser-1b",
    ]);
    expect(filterAndSortCards(SAMPLE_CARDS, "is:oneshot latinum>=500").map((c) => c.id)).toEqual([
      "treasure-oneshot-1701j",
    ]);
    expect(filterAndSortCards(SAMPLE_CARDS, "has:badstuff -has:era").map((c) => c.id)).toEqual([
      "door-opp-chang",
      "door-opp-1701a",
    ]);
  });

  it("supports free-text multi-word matching across name, rules, bad stuff, and flavor", () => {
    expect(filterAndSortCards(SAMPLE_CARDS, "kirk avoid").map((c) => c.id)).toEqual([
      "door-opp-chang",
      "door-opp-1701a",
    ]);
  });

  it("sorts by numeric fields descending or ascending with missing values last", () => {
    const byLevelDesc = filterAndSortCards(SAMPLE_CARDS, "", "level", "desc");
    expect(byLevelDesc.slice(0, 2).map((c) => c.id)).toEqual(["door-opp-chang", "door-opp-1701a"]);

    const byLatAsc = filterAndSortCards(SAMPLE_CARDS, "", "latinum", "asc");
    expect(byLatAsc.slice(0, 2).map((c) => c.id)).toEqual([
      "treasure-hand-phaser-1b",
      "treasure-oneshot-1701j",
    ]);
  });

  it("builds a clean syntax query string from structured Advanced Search filters", () => {
    const filters: SearchFilters = {
      name: "Enterprise",
      text: "no starship",
      badStuff: "",
      flavor: "",
      decks: ["door"],
      types: ["opponent"],
      slots: [],
      factions: ["federation", "klingon"],
      eras: [],
      levelOp: ">=",
      levelVal: "8",
      bonusOp: ">=",
      bonusVal: "",
      treasuresOp: ">=",
      treasuresVal: "2",
      latinumOp: "<=",
      latinumVal: "",
      timing: "",
      isFlags: [],
      hasFlags: ["badstuff"],
    };
    const q = buildQueryFromFilters(filters);
    expect(q).toContain("name:Enterprise");
    expect(q).toContain('text:"no starship"');
    expect(q).toContain("deck:door");
    expect(q).toContain("type:opponent");
    expect(q).toContain("faction:federation,klingon");
    expect(q).toContain("level>=8");
    expect(q).toContain("treasures>=2");
    expect(q).toContain("has:badstuff");
  });
});
