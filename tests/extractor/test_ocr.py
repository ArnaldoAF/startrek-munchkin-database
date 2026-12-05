from pathlib import Path
import numpy as np
from PIL import Image
import pytest

from extractor.ocr import ocr_digits, ocr_image
from extractor.regions import extract_standard_regions, extract_wide_regions
from extractor.templates import IconMatcher

CARDS_ROOT = Path(r"C:\Git\startrek-munchkin-database\STAR TREK MUNCHKIN")


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_ocr_opponent_card_reads_level_title_body_and_treasures():
    from extractor.regions import detect_ribbon_y

    arr = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-OPP-1701a.png").convert("RGB"))
    y1, y2 = detect_ribbon_y(arr)
    tl, tr, emblem = IconMatcher().match_card(arr, y1, y2)
    regions = extract_standard_regions(arr, "opponent", tl, tr, emblem)

    header_txt, header_conf = ocr_image(regions["header"], psm=7)
    title_txt, title_conf = ocr_image(regions["title"], psm=7)
    body_txt, body_conf = ocr_image(regions["body"], psm=6)
    treasures, t_conf = ocr_digits(regions["treasure_badge"])

    assert "LEVEL" in header_txt.upper() and "9" in header_txt
    assert "NCC-1701-A" in title_txt.upper()
    assert "BAD STUFF" in body_txt.upper()
    assert "starship is destroyed" in body_txt.lower()
    assert treasures == 2
    assert header_conf > 60 and title_conf > 60 and body_conf > 60


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_ocr_treasure_card_reads_bonus_title_and_latinum_value():
    from extractor.regions import detect_ribbon_y

    arr = np.array(Image.open(CARDS_ROOT / "TREASURE/TREASURE-HAND--phaser-1b.png").convert("RGB"))
    y1, y2 = detect_ribbon_y(arr)
    tl, tr, emblem = IconMatcher().match_card(arr, y1, y2)
    regions = extract_standard_regions(arr, "treasure", tl, tr, emblem)

    header_txt, _ = ocr_image(regions["header"], psm=7)
    title_txt, _ = ocr_image(regions["title"], psm=7)
    body_txt, _ = ocr_image(regions["body"], psm=6)
    latinum, _ = ocr_digits(regions["latinum_badge"])

    assert "2" in header_txt and "BONUS" in header_txt.upper()
    assert "PHASER TYPE-1B" in title_txt.upper()
    assert "kelvin universe" in body_txt.lower()
    assert latinum == 300


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_ocr_section31_and_callout_pill_cards():
    from extractor.regions import detect_ribbon_y

    # Dark card: Section 31
    arr_s31 = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-CLASS-section-31.png").convert("RGB"))
    reg_s31 = extract_standard_regions(arr_s31, "allegiance", None, None, None)
    title_s31, _ = ocr_image(reg_s31["title"], psm=7)
    body_s31, _ = ocr_image(reg_s31["body"], psm=6, scale=2)
    assert "SECTION 31" in title_s31.upper()
    assert "allies" in body_s31.lower() and "wins" in body_s31.lower()

    # Inline black pill: Enhanced Probe
    arr_ep = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-OPP-28th-cent-probe.png").convert("RGB"))
    y1, y2 = detect_ribbon_y(arr_ep)
    tl, tr, emblem = IconMatcher().match_card(arr_ep, y1, y2)
    reg_ep = extract_standard_regions(arr_ep, "opponent", tl, tr, emblem)
    body_ep, _ = ocr_image(reg_ep["body"], psm=6)
    assert "section 31 is active" in body_ep.lower()


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_ocr_wide_character_and_space_cards():
    arr_c = np.array(Image.open(CARDS_ROOT / "CHAR & SPACE CARDS/1 CHAR-archer-a.png").convert("RGB"))
    reg_c = extract_wide_regions(arr_c, "character")
    title_c, _ = ocr_image(reg_c["title"], psm=7)
    body_c, _ = ocr_image(reg_c["body"], psm=6)
    assert "JONATHAN ARCHER" in title_c.upper()
    assert "warp 5" in body_c.lower()
    assert "against opponents level 10" in body_c.lower()

    arr_s = np.array(Image.open(CARDS_ROOT / "CHAR & SPACE CARDS/SPACE-alpha.png").convert("RGB"))
    reg_s = extract_wide_regions(arr_s, "space")
    title_s, _ = ocr_image(reg_s["title"], psm=7)
    body_s, _ = ocr_image(reg_s["body"], psm=6)
    assert "ALPHA QUADRANT" in title_s.upper()
    assert "cardassian" in body_s.lower()


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_ocr_short_and_colored_ribbon_titles_and_levels():
    from extractor.pipeline import process_single_card

    for rel, exp_name, exp_level in [
        ("DOOR/DOOR-OPP-d7.png", "D7", 8),
        ("DOOR/DOOR-OPP-archer-mirror.png", "JONATHAN ARCHER", 5),
        ("DOOR/DOOR-OPP-xindi-pri.png", "XINDI-PRIMATE", None),
        ("DOOR/DOOR-ALERT-mirror.png", "MIRROR, MIRROR", None),
        ("DOOR/DOOR-CLASS-dominion.png", "DOMINION", None),
        ("TREASURE/DOOR-ALLY-tyler.png", "ASH TYLER", None),
    ]:
        rec = process_single_card(CARDS_ROOT / rel, cards_root=CARDS_ROOT, webp_dir=None)
        assert exp_name in rec["name"].upper(), f"{rel} -> {rec['name']!r}"
        if exp_level is not None:
            assert rec["level"] == exp_level, f"{rel} -> level={rec['level']}"
