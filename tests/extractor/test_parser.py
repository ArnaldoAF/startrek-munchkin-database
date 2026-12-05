from pathlib import Path
from extractor.parser import build_card_record, normalize_text, parse_body, parse_header


def test_normalize_text_fixes_spaced_operators_and_quotes():
    assert normalize_text("“My friends, we’ve come home.”  + 5 if no ship, —5 next combat.") == (
        '"My friends, we\'ve come home." +5 if no ship, -5 next combat.'
    )


def test_parse_header_variants():
    h1 = parse_header("LEVEL 9", "opponent")
    assert h1["level"] == 9
    assert h1["bonus"] is None

    h2 = parse_header("+ 2 BONUS", "treasure")
    assert h2["bonus"] == 2

    h3 = parse_header("—1 BONUS", "ally")
    assert h3["bonus"] == -1

    h4 = parse_header("PLAY DURING ANY COMBAT", "treasure")
    assert h4["play_timing"] == "during_combat"

    h5 = parse_header("+ 5 TO NON-MIRROR OPPONENT", "modifier")
    assert h5["modifier_delta"] == 5

    h6 = parse_header("WANDERING OPPONENT", "modifier")
    assert h6["is_wandering"] is True

    h7 = parse_header("ALERT\nCONDITION: RED", "alert")
    assert h7["alert_condition"] == "red"


def test_parse_body_extracts_flavor_rules_and_bad_stuff():
    raw = (
        '"My friends, we\'ve come home."\n'
        "FEDERATION or Kirk may avoid battle and just take treasure (no level).\n"
        "+ 5 if you have no starship.\n\n"
        "BAD STUFF\n"
        "Your starship is destroyed and you lose one level. If you have no ship, —5 in your next combat."
    )
    parsed = parse_body(raw, "opponent")
    assert parsed["flavor_text"] == "My friends, we've come home."
    assert "FEDERATION or Kirk may avoid battle" in parsed["rules_text"]
    assert "BAD STUFF" not in parsed["rules_text"]
    assert parsed["bad_stuff"] == (
        "Your starship is destroyed and you lose one level. If you have no ship, -5 in your next combat."
    )


def test_build_card_record_populates_schema_and_flags_warnings():
    meta = {
        "id": "door-opp-1701a",
        "folder": "DOOR",
        "prefix": "DOOR-OPP",
        "filename": "DOOR-OPP-1701a.png",
        "rel_path": "DOOR/DOOR-OPP-1701a.png",
        "char_group": None,
        "char_side": None,
    }
    rec = build_card_record(
        meta=meta,
        category="opponent",
        corner_tl=None,
        corner_tr="era_temporal",
        emblem="federation",
        header_raw="LEVEL 9",
        title_raw="NCC-1701-A",
        body_raw='"Hello."\n+ 5 if no ship.\nBAD STUFF\nLose 1 level.',
        treasures=2,
        latinum=None,
        confidences={"header": 92.0, "title": 95.0, "body": 91.0, "badge": 98.0},
    )
    assert rec["id"] == "door-opp-1701a"
    assert rec["deck"] == "door"
    assert rec["card_type"] == "opponent"
    assert rec["level"] == 9
    assert rec["treasures"] == 2
    assert rec["factions"] == ["federation"]
    assert rec["eras"] == ["temporal"]
    assert rec["warnings"] == []

    # Missing level & bad_stuff on opponent should raise explicit audit warnings
    rec_bad = build_card_record(
        meta=meta,
        category="opponent",
        corner_tl=None,
        corner_tr=None,
        emblem=None,
        header_raw="",
        title_raw="NCC-1701-A",
        body_raw="Some text without penalty.",
        treasures=None,
        latinum=None,
        confidences={"header": 30.0, "title": 90.0, "body": 85.0, "badge": 0.0},
    )
    assert "missing_level" in rec_bad["warnings"]
    assert "missing_treasures" in rec_bad["warnings"]
    assert "missing_bad_stuff" in rec_bad["warnings"]


def test_latinum_zero_is_valid_and_inline_bad_stuff_after_levels_badge_extracts():
    parsed = parse_body("End by fighting the Excalbians.\n2 LEVELS BAD STUFF\nYou are weak. And dead.", "opponent")
    assert parsed["bad_stuff"] == "You are weak. And dead."

    meta = {
        "id": "treasure-none-porthos",
        "folder": "TREASURE",
        "prefix": "TREASURE-NONE",
        "filename": "TREASURE-NONE-porthos.png",
        "rel_path": "TREASURE/TREASURE-NONE-porthos.png",
        "char_group": None,
        "char_side": None,
    }
    rec = build_card_record(
        meta=meta,
        category="treasure",
        corner_tl=None,
        corner_tr=None,
        emblem=None,
        header_raw="+ 3 BONUS",
        title_raw="PORTHOS",
        body_raw="Usable if you're the only player in combat.",
        treasures=None,
        latinum=0,
        confidences={"header": 90.0, "title": 96.0, "body": 88.0, "badge": 96.0},
    )
    assert rec["latinum"] == 0
    assert rec["warnings"] == []
