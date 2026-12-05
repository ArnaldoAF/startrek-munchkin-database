from __future__ import annotations

import argparse
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from extractor.ocr import ocr_digits, ocr_image
from extractor.parser import build_card_record
from extractor.regions import (
    detect_ribbon_y,
    extract_standard_regions,
    extract_wide_regions,
    make_tight_ocr_crop,
)
from extractor.templates import (
    IconMatcher,
    classify_border_color,
    is_back_card,
    parse_filename_metadata,
)

DEFAULT_CARDS_ROOT = Path(__file__).resolve().parent.parent / "STAR TREK MUNCHKIN"
DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DEFAULT_WEBP_DIR = Path(__file__).resolve().parent.parent / "public" / "cards"
DEFAULT_OVERRIDES = Path(__file__).resolve().parent / "manual_overrides.json"

_WORKER_MATCHER: IconMatcher | None = None


def _init_worker() -> None:
    global _WORKER_MATCHER
    _WORKER_MATCHER = IconMatcher()


def _export_webp(im: Image.Image, out_path: Path) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    w, h = im.size
    target_w = 460 if w < 1000 else 760
    target_h = round(h * (target_w / w))
    resized = im.resize((target_w, target_h), Image.Resampling.LANCZOS)
    resized.save(out_path, format="WEBP", quality=82, method=4)


def _ocr_with_retry(img: Image.Image, primary_psm: int, min_conf: float = 60.0) -> tuple[str, float]:
    txt, conf = ocr_image(img, psm=primary_psm)
    if txt.strip() and conf >= min_conf:
        return txt, conf
    alt_txt, alt_conf = ocr_image(img, psm=6, scale=2)
    if (alt_txt.strip() and not txt.strip()) or (alt_txt.strip() and alt_conf > conf):
        return alt_txt, alt_conf
    return txt, conf


def _has_alnum(text: str) -> bool:
    return any(ch.isalnum() for ch in text)


def _ocr_title_with_retry(img: Image.Image) -> tuple[str, float]:
    # Try tight crop preserving native proportions first, then un-condensed fallback if empty/low-conf
    tight_native = make_tight_ocr_crop(img, uncondense=1.0, target_h=None, right_aligned=True)
    best_txt, best_conf = ocr_image(tight_native, psm=7, pad=24)
    if _has_alnum(best_txt) and best_conf >= 82.0:
        return best_txt, best_conf

    tight_wide = make_tight_ocr_crop(img, uncondense=1.35, target_h=48, right_aligned=True)
    candidates = [(best_txt, best_conf)]
    for psm in (7, 8, 13):
        t, c = ocr_image(tight_wide, psm=psm, pad=28)
        candidates.append((t, c))
        if _has_alnum(t) and c >= 80.0:
            return t, c

    # Pick candidate with alnum text and highest confidence
    valid = [(t, c) for t, c in candidates if _has_alnum(t)]
    if valid:
        return max(valid, key=lambda x: (x[1], len(x[0].strip())))
    return best_txt, best_conf


def _ocr_header_with_retry(img: Image.Image, category: str) -> tuple[str, float]:
    txt, conf = ocr_image(img, psm=7)
    needs_level = category == "opponent" and ("LEVEL" not in txt.upper() or not any(ch.isdigit() for ch in txt))
    if txt.strip() and conf >= 82.0 and not needs_level:
        return txt, conf

    tight = make_tight_ocr_crop(img, uncondense=1.35, target_h=48, right_aligned=False)
    candidates = [(txt, conf)]
    for psm in (7, 6, 8, 11):
        t, c = ocr_image(tight, psm=psm, pad=24)
        candidates.append((t, c))
        if category == "opponent" and "LEVEL" in t.upper() and any(ch.isdigit() for ch in t) and c >= 82.0:
            return t, c
        if category != "opponent" and _has_alnum(t) and c >= 82.0:
            return t, c

    if category == "opponent":
        with_lvl = [(t, c) for t, c in candidates if "LEVEL" in t.upper() and any(ch.isdigit() for ch in t)]
        if with_lvl:
            return max(with_lvl, key=lambda x: x[1])
    valid = [(t, c) for t, c in candidates if _has_alnum(t)]
    return max(valid, key=lambda x: x[1]) if valid else (txt, conf)


def process_single_card(
    card_path: Path,
    cards_root: Path = DEFAULT_CARDS_ROOT,
    webp_dir: Path | None = DEFAULT_WEBP_DIR,
    matcher: IconMatcher | None = None,
) -> dict[str, Any]:
    """Extract all visual metadata, OCR text, and WebP image for a single front card."""
    rel_path = card_path.relative_to(cards_root)
    meta = parse_filename_metadata(rel_path)
    active_matcher = matcher or _WORKER_MATCHER or IconMatcher()

    with Image.open(card_path) as raw_im:
        im = raw_im.convert("RGB")
        if webp_dir is not None:
            _export_webp(im, webp_dir / f"{meta['id']}.webp")
        arr = np.array(im)

    h, w, _ = arr.shape
    border_rgb = tuple(int(c) for c in arr[15, 15])
    category = classify_border_color(border_rgb, meta["prefix"] or "")

    corner_tl: str | None = None
    corner_tr: str | None = None
    emblem: str | None = None
    header_txt = ""
    header_conf = 100.0
    treasures: int | None = None
    latinum: int | None = None
    badge_conf = 100.0

    if w == 747:
        y1, y2 = detect_ribbon_y(arr)
        corner_tl, corner_tr, emblem = active_matcher.match_card(arr, y1, y2)
        regions = extract_standard_regions(arr, category, corner_tl, corner_tr, emblem)

        header_txt, header_conf = _ocr_header_with_retry(regions["header"], category)
        title_txt, title_conf = _ocr_title_with_retry(regions["title"])
        body_txt, body_conf = _ocr_with_retry(regions["body"], primary_psm=6, min_conf=65.0)

        if "treasure_badge" in regions:
            treasures, badge_conf = ocr_digits(regions["treasure_badge"])
        elif "latinum_badge" in regions:
            latinum, badge_conf = ocr_digits(regions["latinum_badge"])
    else:
        regions = extract_wide_regions(arr, category)
        title_txt, title_conf = _ocr_with_retry(regions["title"], primary_psm=7, min_conf=62.0)
        body_txt, body_conf = _ocr_with_retry(regions["body"], primary_psm=6, min_conf=65.0)

    return build_card_record(
        meta=meta,
        category=category,
        corner_tl=corner_tl,
        corner_tr=corner_tr,
        emblem=emblem,
        header_raw=header_txt,
        title_raw=title_txt,
        body_raw=body_txt,
        treasures=treasures,
        latinum=latinum,
        confidences={
            "header": header_conf,
            "title": title_conf,
            "body": body_conf,
            "badge": badge_conf,
        },
        image_rel_path=f"cards/{meta['id']}.webp",
    )


def _worker_task(args: tuple[str, str, str | None]) -> dict[str, Any]:
    card_str, root_str, webp_str = args
    return process_single_card(
        Path(card_str),
        cards_root=Path(root_str),
        webp_dir=Path(webp_str) if webp_str else None,
        matcher=_WORKER_MATCHER,
    )


def _apply_manual_overrides(records: list[dict[str, Any]], overrides_path: Path) -> None:
    if not overrides_path.exists():
        return
    overrides = json.loads(overrides_path.read_text(encoding="utf-8"))
    for rec in records:
        ov = overrides.get(rec["id"])
        if not ov:
            continue
        for k, v in ov.items():
            rec[k] = v
        # Rebuild full_text and clear resolved warnings
        parts = [
            p
            for p in [
                rec.get("rules_text", ""),
                f"BAD STUFF: {rec['bad_stuff']}" if rec.get("bad_stuff") else "",
                rec.get("flavor_text", ""),
            ]
            if p
        ]
        rec["full_text"] = "\n".join(parts)
        if "warnings" not in ov:
            rec["warnings"] = [
                w
                for w in rec["warnings"]
                if not (
                    (w in {"missing_title", "low_title_conf"} and "name" in ov)
                    or (w == "low_body_conf" and ("rules_text" in ov or "bad_stuff" in ov or "flavor_text" in ov))
                    or (w == "missing_level" and "level" in ov)
                    or (w == "missing_treasures" and "treasures" in ov)
                )
            ]


def run_pipeline(
    cards_root: Path = DEFAULT_CARDS_ROOT,
    output_json: Path = DEFAULT_DATA_DIR / "cards.json",
    audit_json: Path = DEFAULT_DATA_DIR / "audit_report.json",
    webp_dir: Path | None = DEFAULT_WEBP_DIR,
    limit: int | None = None,
    workers: int | None = None,
    only_ids: set[str] | None = None,
    overrides_path: Path = DEFAULT_OVERRIDES,
) -> dict[str, Any]:
    """Scan front cards in parallel and emit normalized cards.json + audit_report.json."""
    front_paths = [
        p for p in sorted(cards_root.rglob("*.png")) if not is_back_card(p.name)
    ]
    if only_ids is not None:
        front_paths = [
            p
            for p in front_paths
            if parse_filename_metadata(p.relative_to(cards_root))["id"] in only_ids
        ]
    if limit is not None:
        front_paths = front_paths[:limit]

    tasks = [
        (str(p), str(cards_root), str(webp_dir) if webp_dir is not None else None)
        for p in front_paths
    ]

    if workers == 1 or len(tasks) <= 2:
        _init_worker()
        records = [_worker_task(t) for t in tasks]
    else:
        with ProcessPoolExecutor(max_workers=workers, initializer=_init_worker) as ex:
            records = list(ex.map(_worker_task, tasks, chunksize=8))

    if only_ids is not None and output_json.exists():
        existing = {
            r["id"]: r
            for r in json.loads(output_json.read_text(encoding="utf-8"))
        }
        for r in records:
            existing[r["id"]] = r
        records = list(existing.values())

    _apply_manual_overrides(records, overrides_path)
    records.sort(key=lambda r: (r["deck"], r["card_type"], r["name"], r["id"]))

    output_json.parent.mkdir(parents=True, exist_ok=True)
    output_json.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")

    by_deck = Counter(r["deck"] for r in records)
    by_type = Counter(r["card_type"] for r in records)
    by_slot = Counter(r["slot"] for r in records)
    warning_cards = [
        {"id": r["id"], "name": r["name"], "source_file": r["source_file"], "warnings": r["warnings"], "confidence": r["confidence"]}
        for r in records
        if r["warnings"]
    ]
    warning_counts = Counter(w for r in records for w in r["warnings"])

    audit = {
        "total_cards": len(records),
        "clean_cards": len(records) - len(warning_cards),
        "flagged_cards_count": len(warning_cards),
        "by_deck": dict(sorted(by_deck.items())),
        "by_type": dict(sorted(by_type.items())),
        "by_slot": dict(sorted(by_slot.items())),
        "warning_counts": dict(sorted(warning_counts.items())),
        "flagged_cards": warning_cards,
    }
    audit_json.parent.mkdir(parents=True, exist_ok=True)
    audit_json.write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")
    return audit


def main() -> None:
    ap = argparse.ArgumentParser(description="Extract Star Trek Munchkin cards dataset")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--workers", type=int, default=None)
    ap.add_argument("--skip-webp", action="store_true")
    ap.add_argument("--ids-file", type=Path, default=None)
    args = ap.parse_args()

    only_ids = None
    if args.ids_file is not None:
        only_ids = {
            ln.strip()
            for ln in args.ids_file.read_text(encoding="utf-8").splitlines()
            if ln.strip()
        }

    summary = run_pipeline(
        limit=args.limit,
        workers=args.workers,
        webp_dir=None if args.skip_webp else DEFAULT_WEBP_DIR,
        only_ids=only_ids,
    )
    print(
        f"Extracted {summary['total_cards']} cards "
        f"({summary['clean_cards']} clean, {summary['flagged_cards_count']} flagged)."
    )
    print("By deck:", summary["by_deck"])
    print("By type:", summary["by_type"])
    print("Warnings:", summary["warning_counts"])


if __name__ == "__main__":
    main()
