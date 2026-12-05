from pathlib import Path
import numpy as np
from PIL import Image
import pytest

from extractor.regions import (
    detect_ribbon_y,
    extract_standard_regions,
    extract_wide_regions,
)

CARDS_ROOT = Path(r"C:\Git\startrek-munchkin-database\STAR TREK MUNCHKIN")


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_detect_ribbon_y_both_layouts():
    arr_high = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-OPP-1701a.png").convert("RGB"))
    arr_low = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-ALERT-admiralty.png").convert("RGB"))
    y1_h, y2_h = detect_ribbon_y(arr_high)
    y1_l, y2_l = detect_ribbon_y(arr_low)
    assert (y1_h, y2_h) == (501, 590)
    assert (y1_l, y2_l) == (598, 687)


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_extract_standard_regions_opponent_masks_treasure_badge():
    arr = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-OPP-1701a.png").convert("RGB"))
    regions = extract_standard_regions(
        arr, category="opponent", corner_tl=None, corner_tr=None, emblem="federation"
    )
    assert set(regions.keys()) >= {"header", "title", "body", "treasure_badge"}
    # Body width is 602 (72..674); bottom-right treasure area should be uniformly masked (no digits)
    body_arr = np.array(regions["body"].convert("L"))
    patch_br = body_arr[-40:, -50:]
    assert patch_br.min() >= 200
    assert int(patch_br.max()) - int(patch_br.min()) <= 5
    # Title should be narrower because federation emblem on left was excluded
    assert regions["title"].width < 550


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_extract_standard_regions_dark_card_and_callout_pill_become_dark_on_light():
    # Section 31 full-dark body should normalize to bright background (>200) with dark text
    arr_s31 = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-CLASS-section-31.png").convert("RGB"))
    reg_s31 = extract_standard_regions(arr_s31, category="allegiance", corner_tl=None, corner_tr=None, emblem=None)
    body_s31 = np.array(reg_s31["body"].convert("L"))
    assert np.median(body_s31) > 200

    # Enhanced Probe inline black callout pill should also normalize to bright background
    arr_ep = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-OPP-28th-cent-probe.png").convert("RGB"))
    reg_ep = extract_standard_regions(arr_ep, category="opponent", corner_tl="era_discovery", corner_tr=None, emblem=None)
    body_ep = np.array(reg_ep["body"].convert("L"))
    # Around y ~ 65% of body is the black pill; its median brightness after normalization must be > 200
    mid_band = body_ep[int(body_ep.shape[0] * 0.55) : int(body_ep.shape[0] * 0.72), :]
    assert np.median(mid_band) > 200


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_extract_standard_regions_header_trims_only_detected_corners():
    arr_full = np.array(Image.open(CARDS_ROOT / "DOOR/DOOR-MOD-wandering-1.png").convert("RGB"))
    arr_both = np.array(Image.open(CARDS_ROOT / "TREASURE/TREASURE-HAND--phaser-1b.png").convert("RGB"))
    reg_full = extract_standard_regions(arr_full, category="modifier", corner_tl=None, corner_tr=None, emblem=None)
    reg_both = extract_standard_regions(arr_both, category="treasure", corner_tl="era_kelvin", corner_tr="slot_hand", emblem=None)
    assert reg_full["header"].width > 580
    assert reg_both["header"].width < 410


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_extract_wide_regions_char_and_space():
    arr_c = np.array(Image.open(CARDS_ROOT / "CHAR & SPACE CARDS/1 CHAR-archer-a.png").convert("RGB"))
    reg_c = extract_wide_regions(arr_c, "character")
    assert set(reg_c.keys()) == {"title", "body"}
    assert np.percentile(np.array(reg_c["title"].convert("L")), 90) > 220
    assert np.median(np.array(reg_c["body"].convert("L"))) > 200

    arr_s = np.array(Image.open(CARDS_ROOT / "CHAR & SPACE CARDS/SPACE-alpha.png").convert("RGB"))
    reg_s = extract_wide_regions(arr_s, "space")
    assert set(reg_s.keys()) == {"title", "body"}
    assert np.median(np.array(reg_s["body"].convert("L"))) > 200


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_wide_bold_treasure_title_never_triggers_pill_inversion():
    arr = np.array(Image.open(CARDS_ROOT / "TREASURE/TREASURE-HEAD-andorian-helmet.png").convert("RGB"))
    reg = extract_standard_regions(arr, category="treasure", corner_tl=None, corner_tr="slot_head", emblem=None)
    title_l = np.array(reg["title"].convert("L"))
    # Background must remain uniformly bright white (>=240) across both top and bottom halves (no inverted gray band)
    assert np.percentile(title_l[:35, :], 85) > 240
    assert np.percentile(title_l[-35:, :], 85) > 240
