from __future__ import annotations

import numpy as np
from PIL import Image


def detect_ribbon_y(arr: np.ndarray) -> tuple[int, int]:
    """Detect exact inner (y1, y2) bounds of the title ribbon on a 747x1122 standard card."""
    strip = arr[150:900, 5:45].mean(axis=(1, 2))
    black_y = np.where(strip < 35)[0] + 150
    spans: list[list[int]] = []
    for y in black_y:
        if not spans or y > spans[-1][1] + 2:
            spans.append([int(y), int(y)])
        else:
            spans[-1][1] = int(y)
    if len(spans) != 2:
        raise ValueError(f"Expected 2 ribbon border spans, found {spans}")
    return spans[0][1] + 1, spans[1][0] - 1


def _normalize_text_crop(patch: np.ndarray) -> Image.Image:
    """Normalize dark-on-light, colored-ribbon, light-on-dark, and inline black-pill text to black-on-white."""
    gray = np.array(Image.fromarray(patch).convert("L"))
    med = float(np.median(gray))
    p10 = float(np.percentile(gray, 10))
    p90 = float(np.percentile(gray, 90))

    # True dark background with light text (e.g. Section 31 black card or Alert red-on-black header):
    # Background median is very dark (< 65) while foreground letters are bright (p90 > 120)
    if med < 65.0 and p90 > 110.0:
        lum = patch.max(axis=2).astype(np.float32)
        inv = np.clip(255.0 - (lum - 28.0) * (255.0 / 185.0), 0, 255).astype(np.uint8)
        return Image.fromarray(inv).convert("RGB")

    # Colored ribbon or light background with black text:
    # Check for inline horizontal black callout pills inside light-gray body (e.g. Enhanced Probe)
    out_gray = gray.astype(np.float32)
    if med >= 140.0 and gray.shape[0] > 60 and gray.shape[1] > 80:
        pill_rows = np.where(
            ((gray < 45).mean(axis=1) > 0.45) | ((gray[:, 20:40] < 40).mean(axis=1) > 0.8)
        )[0]
        if len(pill_rows) > 8:
            spans: list[list[int]] = []
            for y in pill_rows:
                if not spans or y > spans[-1][1] + 15:
                    spans.append([int(y), int(y)])
                else:
                    spans[-1][1] = int(y)
            for y_start, y_end in spans:
                if y_end - y_start >= 35:
                    for ry in range(y_start, y_end + 1):
                        dark_cols = np.where(gray[ry] < 60)[0]
                        if len(dark_cols) > 40:
                            xs, xe = int(dark_cols[0]), int(dark_cols[-1]) + 1
                            sub = gray[ry, xs:xe].astype(np.float32)
                            out_gray[ry, xs:xe] = 255.0 - sub

    # Stretch background (colored ribbon ~75-185 or light gray ~205-230) smoothly to 255 white
    # without clipping anti-aliased strokes of dark letters.
    bg_level = float(np.percentile(out_gray, 85))
    if bg_level > p10 + 30.0 and bg_level < 252.0:
        out_gray = np.clip(out_gray * (255.0 / bg_level), 0, 255)

    return Image.fromarray(out_gray.astype(np.uint8)).convert("RGB")


def _mask_header_outer_corners(header_patch: np.ndarray, hx0: int, hx1: int) -> np.ndarray:
    """Replace outer rounded card border curves in the header box with clean header background."""
    out = header_patch.copy()
    h, w, _ = out.shape
    # Sample pure header background from the top unobstructed margin strip (y=4..10)
    top_strip = out[4:10, min(80, w // 4) : max(w - 80, (3 * w) // 4)]
    bg = np.median(top_strip, axis=(0, 1)).astype(np.uint8)
    yy, xx = np.ogrid[76 : 76 + h, hx0:hx1]
    tl_mask = (xx < 132) & (yy < 132) & (((xx - 132) ** 2 + (yy - 132) ** 2) > 54 ** 2)
    tr_mask = (xx > 615) & (yy < 132) & (((xx - 615) ** 2 + (yy - 132) ** 2) > 54 ** 2)
    out[tl_mask | tr_mask] = bg
    return out


def _extract_latinum_crop(patch: np.ndarray) -> Image.Image:
    """Isolate white outlined latinum digits over the golden latinum bar into crisp black-on-white."""
    # White digit interiors have R>230, G>230, B>230; background & gold bar are darker/saturated
    is_white = (patch[:, :, 0] > 232) & (patch[:, :, 1] > 232) & (patch[:, :, 2] > 232)
    out = np.full(patch.shape[:2], 255, dtype=np.uint8)
    out[is_white] = 0
    return Image.fromarray(out).convert("RGB")


def _extract_treasure_badge_crop(patch: np.ndarray) -> Image.Image:
    """Isolate white treasure count digit inside yellow-outlined box."""
    # Exclude border pixels (outer 6px where yellow box border lives) and isolate pure white digit
    inner = patch.copy()
    is_white = (inner[:, :, 0] > 235) & (inner[:, :, 1] > 235) & (inner[:, :, 2] > 235)
    out = np.full(inner.shape[:2], 255, dtype=np.uint8)
    out[is_white] = 0
    return Image.fromarray(out).convert("RGB")


def extract_standard_regions(
    arr: np.ndarray,
    category: str,
    corner_tl: str | None,
    corner_tr: str | None,
    emblem: str | None,
) -> dict[str, Image.Image]:
    """Crop and preprocess OCR-ready regions for a 747x1122 standard card."""
    y1, y2 = detect_ribbon_y(arr)

    if category == "alert":
        # Alert header text sits inside the center black box (x=168..579) flanked by solid red side panels
        header_patch = arr[76:176, 168:579]
    else:
        hx0 = 180 if corner_tl else 72
        hx1 = 566 if corner_tr else 675
        header_patch = _mask_header_outer_corners(arr[76:176, hx0:hx1], hx0, hx1)

    if emblem in {"federation", "not_federation"}:
        tx0 = 212
    elif emblem:
        tx0 = 150
    else:
        tx0 = 42
    # Stop at x=610 (cleanly before the right black vertical divider bar at x=614..624)
    title_patch = arr[y1 + 4 : y2 - 4, tx0:610]

    body_patch = arr[y2 + 10 : 1045, 72:674].copy()

    regions: dict[str, Image.Image] = {}

    if category == "opponent":
        # Extract bottom-right treasure badge & mask it out of body
        badge_patch = arr[935:1026, 588:658]
        regions["treasure_badge"] = _extract_treasure_badge_crop(badge_patch)
        by_rel = 932 - (y2 + 10)
        bx_rel = 586 - 72
        if by_rel >= 0:
            bg_val = body_patch[0, 0]
            body_patch[by_rel:, bx_rel:] = bg_val
    elif category in {"treasure", "ally", "ship"}:
        # Check for bottom-center latinum badge (pure white digit pixels in y=942..1035, x=295..452)
        lat_patch = arr[942:1035, 295:452]
        white_cnt = int(
            ((lat_patch[:, :, 0] > 232) & (lat_patch[:, :, 1] > 232) & (lat_patch[:, :, 2] > 232)).sum()
        )
        if white_cnt > 120:
            regions["latinum_badge"] = _extract_latinum_crop(lat_patch)
            ly_rel = 940 - (y2 + 10)
            lx0_rel = 295 - 72
            lx1_rel = 452 - 72
            if ly_rel >= 0:
                bg_val = body_patch[0, 0]
                body_patch[ly_rel:, lx0_rel:lx1_rel] = bg_val

    regions["header"] = _normalize_text_crop(header_patch)
    regions["title"] = _normalize_text_crop(title_patch)
    regions["body"] = _normalize_text_crop(body_patch)
    return regions


def extract_wide_regions(arr: np.ndarray, category: str) -> dict[str, Image.Image]:
    """Crop and preprocess OCR-ready regions for a 1797x1122 Character or Space card."""
    if category == "character":
        # Dynamically find black title box bounds between left tan frame and right tan half-pill cap
        row_mid = arr[140, 250:1220]
        is_black_or_yellow = (row_mid[:, 2] < 60)  # tan has high blue (>80); yellow/black have low blue (<60)
        xs = np.where(is_black_or_yellow)[0] + 250
        tx0 = int(xs.min()) + 2 if len(xs) else 316
        tx1 = int(xs.max()) - 2 if len(xs) else 1150

        title_patch = arr[68:216, tx0:tx1]
        # Body area: between portrait right edge and level track divider
        body_row = arr[300, 500:1265]
        b_xs = np.where(body_row[:, 2] < 60)[0] + 500
        bx0 = max(610, int(b_xs.min()) + 4) if len(b_xs) else 620
        body_patch = arr[220:1045, bx0:1250]

        def yellow_on_black_to_bw(patch: np.ndarray) -> Image.Image:
            # Smooth luminance inversion weighted toward red+green yellow channels preserves anti-aliasing
            rg = (patch[:, :, 0].astype(np.float32) + patch[:, :, 1].astype(np.float32)) * 0.5
            b = patch[:, :, 2].astype(np.float32)
            # Suppress non-yellow tan/white accents; boost crisp yellow text on black
            score = np.clip(rg - b * 0.7, 0, 255)
            inv = np.clip(255.0 - score * 1.25, 0, 255).astype(np.uint8)
            return Image.fromarray(inv).convert("RGB")

        return {
            "title": yellow_on_black_to_bw(title_patch),
            "body": yellow_on_black_to_bw(body_patch),
        }

    if category == "space":
        title_patch = arr[620:750, 480:1602]
        body_patch = arr[772:1042, 100:1695]
        return {
            "title": _normalize_text_crop(title_patch),
            "body": _normalize_text_crop(body_patch),
        }

    raise ValueError(f"Unsupported wide card category: {category}")
