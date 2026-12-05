from __future__ import annotations

import re
from typing import Any

_SLOT_BY_CORNER = {
    "slot_hand": "hand",
    "slot_2hands": "2hands",
    "slot_head": "head",
    "slot_armor": "armor",
    "slot_feet": "feet",
    "slot_ship_mod": "ship_mod",
}

_SLOT_BY_PREFIX = {
    "TREASURE-HAND": "hand",
    "TREASURE-2HANDS": "2hands",
    "TREASURE-HEAD": "head",
    "TREASURE-ARMOR": "armor",
    "TREASURE-FEET": "feet",
    "TREASURE-BODY": "armor",
    "TREASURE-SHIP": "ship_mod",
}

_ERA_BY_CORNER = {
    "era_kelvin": "kelvin",
    "era_mirror": "mirror",
    "era_discovery": "discovery",
    "era_temporal": "temporal",
}


def normalize_text(text: str) -> str:
    """Normalize smart quotes, spaced arithmetic signs, and whitespace from OCR output."""
    if not text:
        return ""
    s = (
        text.replace("\u201c", '"')
        .replace("\u201d", '"')
        .replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\r\n", "\n")
    )
    # Normalize spaced + / - before numbers (card font puts space after + / —)
    s = re.sub(r"(?<!\w)\+\s+(\d)", r"+\1", s)
    s = re.sub(r"[\u2014\u2013-]\s*(\d)", r"-\1", s)
    # Normalize horizontal whitespace per line while preserving paragraph structure
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in s.split("\n")]
    s = "\n".join(lines)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def clean_title(raw: str) -> str:
    """Clean OCR'd card title string and fix common condensed-font ship/faction substitutions."""
    s = normalize_text(raw).replace("\n", " ")
    s = re.sub(r"\s+", " ", s).strip()
    # Strip stray leading emblem edge artifacts
    s = re.sub(r"^(?:[-)\]|—~]+\s+|[)\]|—~]+)", "", s)
    s = re.sub(r"\bU\.?[S58]\.?[S58]\.?\s+", "U.S.S. ", s)
    s = re.sub(r"\bI\.?[S58]\.?[S58]\.?\s+", "I.S.S. ", s)
    s = re.sub(r"\bNGC-(\d)", r"NCC-\1", s)
    s = re.sub(r"\bNGIA-(\d)", r"NCIA-\1", s)
    s = s.replace("FERENG!", "FERENGI")
    return s.strip()


def parse_header(raw: str, category: str) -> dict[str, Any]:
    """Parse structured header values (level, bonus, modifier delta, timing, alert condition)."""
    norm = normalize_text(raw)
    upper = norm.upper()

    level: int | None = None
    bonus: int | None = None
    modifier_delta: int | None = None
    alert_condition: str | None = None
    play_timing: str | None = None
    is_wandering = "WANDERING OPPONENT" in upper
    is_wormhole = "WORMHOLE" in upper

    m_lvl = re.search(r"\bLEVEL\s+([0-9OIl]+)\b", upper)
    if m_lvl:
        tok = m_lvl.group(1).replace("O", "0").replace("I", "1").replace("L", "1")
        if tok.isdigit():
            level = int(tok)

    m_bon = re.search(r"([+-]?\d+)\s*BONUS\b", upper)
    if m_bon:
        bonus = int(m_bon.group(1))

    m_mod = re.search(r"([+-]\d+)\s*TO\b", upper)
    if m_mod:
        modifier_delta = int(m_mod.group(1))

    m_cond = re.search(r"CONDITION:\s*([A-Z]+)", upper)
    if m_cond:
        alert_condition = m_cond.group(1).lower()

    if "PLAY AT ANY TIME" in upper:
        play_timing = "any_time"
    elif "PLAY DURING ANY COMBAT" in upper:
        play_timing = "during_combat"
    elif "PLAY WITH CARD FROM HAND" in upper:
        play_timing = "from_hand"

    return {
        "header_raw": norm,
        "level": level,
        "bonus": bonus,
        "modifier_delta": modifier_delta,
        "alert_condition": alert_condition,
        "play_timing": play_timing,
        "is_wandering": is_wandering,
        "is_wormhole": is_wormhole,
    }


def parse_body(raw: str, category: str) -> dict[str, str]:
    """Split body OCR text into flavor_text, rules_text, bad_stuff, and full_text."""
    norm = normalize_text(raw)
    if not norm:
        return {"flavor_text": "", "rules_text": "", "bad_stuff": "", "full_text": ""}

    bad_stuff = ""
    main_part = norm

    m_bad = re.search(r"\bBAD\s*STUFF\b[:\s]*", norm, flags=re.IGNORECASE)
    if m_bad:
        main_part = norm[: m_bad.start()].strip()
        bad_stuff = norm[m_bad.end() :].strip()

    paragraphs = [p.strip() for p in re.split(r"\n{2,}", main_part) if p.strip()]
    flavor_parts: list[str] = []
    rule_parts: list[str] = []

    for idx, para in enumerate(paragraphs):
        single_line = re.sub(r"\s+", " ", para).strip()
        is_quoted = (
            len(single_line) >= 3
            and single_line.startswith('"')
            and single_line.endswith('"')
            and single_line.count('"') == 2
        )
        is_paren_only = (
            len(paragraphs) == 1
            and single_line.startswith("(")
            and single_line.endswith(")")
        )
        if is_quoted or is_paren_only:
            flavor_parts.append(single_line.strip('"').strip())
        else:
            # Handle quote on first lines followed immediately by rules in same Tesseract paragraph
            lines = para.split("\n")
            if idx == 0 and lines[0].startswith('"'):
                quote_buf = []
                rest_start = 0
                for li, ln in enumerate(lines):
                    quote_buf.append(ln)
                    if ln.rstrip().endswith('"') and (li > 0 or ln.count('"') >= 2):
                        rest_start = li + 1
                        break
                joined_q = " ".join(quote_buf).strip()
                if joined_q.startswith('"') and joined_q.endswith('"') and joined_q.count('"') == 2:
                    flavor_parts.append(joined_q.strip('"').strip())
                    rem = " ".join(lines[rest_start:]).strip()
                    if rem:
                        rule_parts.append(rem)
                    continue
            rule_parts.append(single_line)

    flavor_text = " ".join(flavor_parts).strip()
    rules_text = "\n".join(rule_parts).strip()
    bad_stuff_clean = re.sub(r"\s+", " ", bad_stuff).strip()
    full_parts = [p for p in [rules_text, f"BAD STUFF: {bad_stuff_clean}" if bad_stuff_clean else "", flavor_text] if p]

    return {
        "flavor_text": flavor_text,
        "rules_text": rules_text,
        "bad_stuff": bad_stuff_clean,
        "full_text": "\n".join(full_parts),
    }


def _derive_deck_and_type(meta: dict[str, Any], category: str, corner_tl: str | None) -> tuple[str, str]:
    folder = meta["folder"]
    prefix = meta["prefix"] or ""

    if folder == "DOOR":
        deck = "door"
    elif folder == "TREASURE":
        deck = "treasure"
    elif prefix == "CHAR":
        deck = "character"
    elif prefix == "SPACE":
        deck = "space"
    else:
        deck = "other"

    if prefix == "TREASURE-ONESHOT" or corner_tl == "badge_oneshot":
        card_type = "oneshot"
    elif prefix in {"TREASURE-HAND", "TREASURE-2HANDS", "TREASURE-HEAD", "TREASURE-ARMOR", "TREASURE-FEET", "TREASURE-BODY", "TREASURE-SHIP"}:
        card_type = "equipment"
    elif prefix in {"DOOR-ALLY", "TREASURE-ALLY"} or corner_tl in {"badge_ally_green", "badge_ally_gold"}:
        card_type = "ally"
    elif prefix == "DOOR-SHIP" or corner_tl == "badge_ship":
        card_type = "ship"
    elif prefix == "TREASURE-NONE":
        card_type = "special"
    elif prefix == "TREASURE-OTHER":
        card_type = "special"
    else:
        card_type = category

    return deck, card_type


def build_card_record(
    meta: dict[str, Any],
    category: str,
    corner_tl: str | None,
    corner_tr: str | None,
    emblem: str | None,
    header_raw: str,
    title_raw: str,
    body_raw: str,
    treasures: int | None,
    latinum: int | None,
    confidences: dict[str, float],
    image_rel_path: str | None = None,
) -> dict[str, Any]:
    """Assemble normalized searchable CardRecord and run automated quality audit checks."""
    deck, card_type = _derive_deck_and_type(meta, category, corner_tl)
    name = clean_title(title_raw)
    hdr = parse_header(header_raw, category)
    body = parse_body(body_raw, category)

    slot = _SLOT_BY_CORNER.get(corner_tr or "") or _SLOT_BY_PREFIX.get(meta["prefix"] or "", "none")

    eras: list[str] = []
    for c in (corner_tl, corner_tr):
        if c in _ERA_BY_CORNER and _ERA_BY_CORNER[c] not in eras:
            eras.append(_ERA_BY_CORNER[c])

    factions: list[str] = []
    restrictions: list[str] = []
    if emblem == "not_federation":
        restrictions.append("not_federation")
    elif emblem:
        factions.append(emblem)

    if meta["prefix"] == "DOOR-CLASS":
        slug_fac = meta["id"].replace("door-class-", "").replace("-rev", "").replace("-", "_")
        if slug_fac not in {"super", "visitor"} and slug_fac not in factions:
            factions.append(slug_fac)

    # Detect Go Up a Level treasures
    is_gual = "go up a level" in body["rules_text"].lower() or "go up 1 level" in body["rules_text"].lower()
    if card_type == "special" and is_gual:
        card_type = "gual"

    warnings: list[str] = []
    if not name or (len(name) < 2 and name.upper() != "Q"):
        warnings.append("missing_title")
    if category == "opponent":
        if hdr["level"] is None and "???" not in hdr["header_raw"]:
            warnings.append("missing_level")
        if treasures is None:
            warnings.append("missing_treasures")
        if not body["bad_stuff"]:
            warnings.append("missing_bad_stuff")
    if category in {"treasure", "ally", "ship"} and latinum is not None and (latinum < 0 or latinum > 3000 or latinum % 50 != 0):
        warnings.append("suspicious_latinum")
    if confidences.get("title", 100.0) < 55.0:
        warnings.append("low_title_conf")
    if confidences.get("body", 100.0) < 55.0 and (body["rules_text"] or body["flavor_text"]):
        warnings.append("low_body_conf")

    return {
        "id": meta["id"],
        "name": name,
        "deck": deck,
        "card_type": card_type,
        "border_category": category,
        "slot": slot,
        "level": hdr["level"],
        "bonus": hdr["bonus"],
        "modifier_delta": hdr["modifier_delta"],
        "treasures": treasures,
        "latinum": latinum,
        "play_timing": hdr["play_timing"],
        "alert_condition": hdr["alert_condition"],
        "is_wandering": hdr["is_wandering"],
        "is_wormhole": hdr["is_wormhole"] or corner_tl == "badge_wormhole" or corner_tr == "badge_wormhole",
        "is_oneshot": card_type == "oneshot",
        "factions": factions,
        "eras": eras,
        "restrictions": restrictions,
        "header_raw": hdr["header_raw"],
        "rules_text": body["rules_text"],
        "bad_stuff": body["bad_stuff"],
        "flavor_text": body["flavor_text"],
        "full_text": body["full_text"],
        "char_group": meta["char_group"],
        "char_side": meta["char_side"],
        "source_prefix": meta["prefix"],
        "source_file": meta["rel_path"],
        "image": image_rel_path or f"cards/{meta['id']}.webp",
        "confidence": {k: round(float(v), 1) for k, v in confidences.items()},
        "warnings": warnings,
    }
