from pathlib import Path
import numpy as np
from PIL import Image
import pytest

from extractor.templates import (
    IconMatcher,
    classify_border_color,
    is_back_card,
    parse_filename_metadata,
)

CARDS_ROOT = Path(r"C:\Git\startrek-munchkin-database\STAR TREK MUNCHKIN")


def test_is_back_card_only_flags_exact_card_backs():
    assert is_back_card("DOOR_BACK.png") is True
    assert is_back_card("TREASURE_BACK.png") is True
    assert is_back_card("SPACE_BACK2.png") is True
    assert is_back_card("TREASURE-NONE-backpack.png") is False
    assert is_back_card("DOOR-OPP-1701a.png") is False


def test_parse_filename_metadata_variants():
    m1 = parse_filename_metadata(Path("DOOR/DOOR-OPP-1701a.png"))
    assert m1["id"] == "door-opp-1701a"
    assert m1["folder"] == "DOOR"
    assert m1["prefix"] == "DOOR-OPP"

    m2 = parse_filename_metadata(Path("TREASURE/DOOR-ALLY-7of9.png"))
    assert m2["id"] == "treasure-door-ally-7of9"
    assert m2["folder"] == "TREASURE"
    assert m2["prefix"] == "DOOR-ALLY"

    m3 = parse_filename_metadata(Path("CHAR & SPACE CARDS/6 CHAR-sisko 2-b.png"))
    assert m3["prefix"] == "CHAR"
    assert m3["char_group"] == "sisko"
    assert m3["char_side"] == "b"

    m4 = parse_filename_metadata(Path("CHAR & SPACE CARDS/SPACE-alpha.png"))
    assert m4["prefix"] == "SPACE"
    assert m4["char_group"] is None


@pytest.mark.parametrize(
    ("rgb", "prefix", "expected"),
    [
        ((60, 116, 255), "DOOR-OPP", "opponent"),
        ((177, 40, 38), "DOOR-ALERT", "alert"),
        ((134, 60, 255), "DOOR-MOD", "modifier"),
        ((41, 174, 54), "DOOR-ALLY", "ally"),
        ((255, 255, 255), "DOOR-SHIP", "ship"),
        ((87, 103, 127), "DOOR-PORTAL", "portal"),
        ((87, 103, 127), "SPACE", "space"),
        ((210, 174, 0), "TREASURE-HAND", "treasure"),
        ((0, 0, 0), "CHAR", "character"),
        ((32, 32, 32), "DOOR-CLASS", "allegiance"),
    ],
)
def test_classify_border_color(rgb, prefix, expected):
    assert classify_border_color(rgb, prefix) == expected


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
@pytest.mark.parametrize(
    ("rel", "exp_tl", "exp_tr", "exp_emblem"),
    [
        ("DOOR/DOOR-OPP-1701a.png", None, None, "federation"),
        ("TREASURE/TREASURE-HAND--phaser-1b.png", "era_kelvin", "slot_hand", None),
        ("TREASURE/TREASURE-HAND-varon-t.png", None, "slot_hand", "not_federation"),
        ("DOOR/DOOR-OPP-28th-cent-probe.png", "era_discovery", None, None),
        ("DOOR/DOOR-OPP-intendant-kira.png", None, "era_mirror", "alliance_mirror"),
        ("DOOR/DOOR-MOD-wandering-1.png", None, None, None),
        ("TREASURE/TREASURE-ARMOR-torchbearer.png", None, "slot_armor", "klingon"),
        ("DOOR/DOOR-OPP-andorians.png", None, None, "federation"),
        ("DOOR/DOOR-ALERT-admiralty.png", None, None, None),
        ("DOOR/DOOR-CLASS-section-31.png", None, None, None),
        ("TREASURE/DOOR-ALLY-tyler.png", "badge_ally_green", "era_discovery", "klingon"),
    ],
)
def test_icon_matcher_on_real_cards(rel, exp_tl, exp_tr, exp_emblem):
    from extractor.regions import detect_ribbon_y

    matcher = IconMatcher()
    arr = np.array(Image.open(CARDS_ROOT / rel).convert("RGB"))
    y1, y2 = detect_ribbon_y(arr)
    tl, tr, emblem = matcher.match_card(arr, y1, y2)
    assert tl == exp_tl
    assert tr == exp_tr
    assert emblem == exp_emblem
