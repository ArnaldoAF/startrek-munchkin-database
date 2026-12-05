from __future__ import annotations

from pathlib import Path
import re
import numpy as np
from PIL import Image

BACK_FILES: set[str] = {"DOOR_BACK.png", "TREASURE_BACK.png", "SPACE_BACK2.png"}

ICON_DIR = Path(__file__).resolve().parent / "icons"
CORNER_DIR = ICON_DIR / "corner"
EMBLEM_DIR = ICON_DIR / "emblem"

_EMBLEM_TEMPLATE_BG: dict[str, tuple[int, int, int]] = {
    "not_federation": (210, 174, 0),
}
_DEFAULT_EMBLEM_BG = (60, 116, 255)

_CORNER_RADIUS_MASK: np.ndarray | None = None


def _get_corner_mask() -> np.ndarray:
    global _CORNER_RADIUS_MASK
    if _CORNER_RADIUS_MASK is None:
        yy, xx = np.ogrid[:95, :95]
        _CORNER_RADIUS_MASK = ((xx - 47) ** 2 + (yy - 47) ** 2) <= 38 ** 2
    return _CORNER_RADIUS_MASK


def is_back_card(filename: str) -> bool:
    """Return True only for the known card-back image filenames."""
    return Path(filename).name in BACK_FILES


def _slugify(value: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return s


def parse_filename_metadata(rel_path: Path) -> dict[str, str | None]:
    """Parse folder, card prefix, unique id, and character side from relative card path."""
    parts = rel_path.parts
    folder = parts[0] if len(parts) > 1 else ""
    stem = rel_path.stem
    name = rel_path.name

    char_group: str | None = None
    char_side: str | None = None

    if folder == "CHAR & SPACE CARDS":
        m = re.match(r"^\d+\s+CHAR-(.+)-([ab])$", stem, re.IGNORECASE)
        if m:
            prefix = "CHAR"
            char_group = re.sub(r"\s+\d+$", "", m.group(1).strip().lower())
            char_side = m.group(2).lower()
            card_id = f"char-{_slugify(char_group)}-{char_side}"
        elif stem.upper().startswith("SPACE-"):
            prefix = "SPACE"
            card_id = _slugify(stem)
        else:
            prefix = "CHAR_SPACE"
            card_id = _slugify(stem)
    else:
        tokens = stem.split("-")
        prefix = "-".join(tokens[:2]) if len(tokens) >= 2 else stem
        folder_slug = _slugify(folder)
        stem_slug = _slugify(stem)
        # Keep unique ID even when DOOR-* files live inside TREASURE/
        if folder == "TREASURE" and prefix.startswith("DOOR-"):
            card_id = f"{folder_slug}-{stem_slug}"
        else:
            card_id = stem_slug

    return {
        "id": card_id,
        "folder": folder,
        "prefix": prefix,
        "filename": name,
        "rel_path": rel_path.as_posix(),
        "char_group": char_group,
        "char_side": char_side,
    }


def classify_border_color(rgb: tuple[int, int, int], prefix: str) -> str:
    """Classify card category using border RGB and filename prefix cross-check."""
    if prefix == "CHAR":
        return "character"
    if prefix == "SPACE":
        return "space"
    if prefix == "DOOR-CLASS":
        return "allegiance"

    r, g, b = rgb
    if b > 190 and r < 100 and g < 150:
        return "opponent"
    if r > 140 and g < 80 and b < 80:
        return "alert"
    if r > 100 and b > 200 and g < 100:
        return "modifier"
    if g > 130 and r < 80 and b < 90:
        return "ally"
    if r > 220 and g > 220 and b > 220:
        return "ship"
    if r > 170 and g > 130 and b < 50:
        return "treasure"
    if 65 <= r <= 115 and 80 <= g <= 130 and 100 <= b <= 160:
        return "portal"
    return "unknown"


class IconMatcher:
    """Deterministic template matcher for corner badges/slots/eras and ribbon faction emblems."""

    def __init__(self, icon_dir: Path = ICON_DIR) -> None:
        self.corner_templates: dict[str, np.ndarray] = {}
        self.emblem_templates: dict[str, tuple[np.ndarray, np.ndarray]] = {}
        self._load_templates(icon_dir)

    def _load_templates(self, icon_dir: Path) -> None:
        corner_dir = icon_dir / "corner"
        for p in sorted(corner_dir.glob("*.png")):
            arr = np.array(Image.open(p).convert("RGB"), dtype=np.int16)
            self.corner_templates[p.stem] = arr

        emblem_dir = icon_dir / "emblem"
        for p in sorted(emblem_dir.glob("*.png")):
            arr = np.array(Image.open(p).convert("RGB"), dtype=np.int16)
            bg = np.array(_EMBLEM_TEMPLATE_BG.get(p.stem, _DEFAULT_EMBLEM_BG), dtype=np.int16)
            diff_bg = np.abs(arr - bg).max(axis=2) > 32
            is_black = arr.max(axis=2) < 35
            band_mask = np.zeros(arr.shape[:2], dtype=bool)
            band_mask[15:23, :] = True
            band_mask[104:110, :] = True
            top_art_area = np.zeros(arr.shape[:2], dtype=bool)
            top_art_area[:15, :] = True
            fg = diff_bg & ~(is_black & band_mask)
            fg[top_art_area] &= arr[top_art_area].max(axis=1) > 70
            fg[:, 92:] = False

            ys, xs = np.where(fg)
            if len(ys) > 0:
                y0, y1_b = int(ys.min()), int(ys.max()) + 1
                x0, x1_b = int(xs.min()), int(xs.max()) + 1
                crop_arr = arr[y0:y1_b, x0:x1_b]
                crop_fg = fg[y0:y1_b, x0:x1_b].copy()
                # Restrict matching core to inside the ribbon (y >= 24) so different artwork above ribbon never skews MAD
                if y0 < 24:
                    crop_fg[: 24 - y0, :] = False
                if int(crop_fg.sum()) < 50:
                    crop_fg = fg[y0:y1_b, x0:x1_b]
                self.emblem_templates[p.stem] = (crop_arr, crop_fg, (y0, x0))
            else:
                self.emblem_templates[p.stem] = (arr, fg, (0, 0))

    def match_corner(self, strip: np.ndarray, nominal_x0: int = 0) -> str | None:
        """Match a corner icon (with small horizontal shift tolerance) against corner templates."""
        mask = _get_corner_mask()
        center = strip[:, nominal_x0 : nominal_x0 + 95].astype(np.int16)
        if center[mask].std() < 12.0:
            return None

        best_name: str | None = None
        best_mad = 999.0
        max_x = strip.shape[1] - 95
        for dx in (0, -6, 6, -12, 12):
            x0 = nominal_x0 + dx
            if x0 < 0 or x0 > max_x:
                continue
            p_int = strip[:, x0 : x0 + 95].astype(np.int16)[mask]
            for name, tpl in self.corner_templates.items():
                mad = float(np.abs(p_int - tpl[mask]).mean())
                if mad < best_mad:
                    best_mad = mad
                    best_name = name
                if best_mad < 8.0:
                    return best_name

        if best_name is not None and best_mad <= 24.0:
            return best_name
        return None

    def match_emblem(self, strip: np.ndarray, ribbon_bg: tuple[int, int, int]) -> str | None:
        """Match a wide title-left strip (y1-16..y2+4, x=12..164) against faction/restriction emblems."""
        p_int = strip.astype(np.int16)
        bg = np.array(ribbon_bg, dtype=np.int16)

        # Quick check: in ribbon interior (y=24..102, x=8..116), are there non-bg, non-black pixels?
        interior = p_int[24:102, 8:116]
        diff_bg = np.abs(interior - bg).max(axis=2) > 30
        non_black = interior.max(axis=2) > 45
        if int((diff_bg & non_black).sum()) < 60:
            return None

        best_name: str | None = None
        best_score = 999.0
        sh, sw, _ = p_int.shape

        for name, (tpl, fg_mask, (ty0, tx0)) in self.emblem_templates.items():
            th, tw, _ = tpl.shape
            # Nominal anchor in strip coordinates: strip starts at x=12, template crop started at x=36 -> offset +24
            base_x = 24 + tx0
            for dx in range(-28, 25, 4):
                x0 = base_x + dx
                if x0 < 0 or x0 + tw > sw:
                    continue
                for dy in range(-6, 7, 2):
                    y0 = ty0 + dy
                    if y0 < 0 or y0 + th > sh:
                        continue
                    win = p_int[y0 : y0 + th, x0 : x0 + tw]
                    mad = float(np.abs(win[fg_mask] - tpl[fg_mask]).mean())
                    if mad < best_score:
                        best_score = mad
                        best_name = name
                    if best_score < 6.0:
                        return best_name

        if best_name is not None and best_score <= 28.0:
            return best_name
        return None

    def match_card(
        self, arr: np.ndarray, y1: int, y2: int
    ) -> tuple[str | None, str | None, str | None]:
        """Detect top-left icon, top-right icon, and ribbon-left emblem on a 747x1122 card."""
        # Pass slightly wider corner strips so icons shifted by +/- 6..12px (e.g. Discovery delta in TR) match cleanly
        tl_strip = arr[78:173, 63:182]
        tr_strip = arr[78:173, 564:683]
        tl = self.match_corner(tl_strip, nominal_x0=12)
        tr = self.match_corner(tr_strip, nominal_x0=12)

        ribbon_bg = tuple(int(c) for c in arr[y1 + 45, 10])
        emb_strip = arr[y1 - 16 : y2 + 4, 12:164]
        emblem = self.match_emblem(emb_strip, ribbon_bg)
        return tl, tr, emblem
