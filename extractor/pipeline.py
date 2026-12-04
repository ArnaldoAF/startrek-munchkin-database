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

        header_txt, header_conf = _ocr_with_retry(regions["header"], primary_psm=7, min_conf=62.0)
        if category == "opponent" and "LEVEL" not in header_txt.upper():
            alt_h, alt_hc = ocr_image(regions["header"], psm=11, scale=2)
            if "LEVEL" in alt_h.upper():
                header_txt, header_conf = alt_h, alt_hc

        title_txt, title_conf = _ocr_with_retry(regions["title"], primary_psm=7, min_conf=62.0)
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


def run_pipeline(
    cards_root: Path = DEFAULT_CARDS_ROOT,
    output_json: Path = DEFAULT_DATA_DIR / "cards.json",
    audit_json: Path = DEFAULT_DATA_DIR / "audit_report.json",
    webp_dir: Path | None = DEFAULT_WEBP_DIR,
    limit: int | None = None,
    workers: int | None = None,
) -> dict[str, Any]:
    """Scan all front cards in parallel and emit normalized cards.json + audit_report.json."""
    front_paths = [
        p for p in sorted(cards_root.rglob("*.png")) if not is_back_card(p.name)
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
    args = ap.parse_args()

    summary = run_pipeline(
        limit=args.limit,
        workers=args.workers,
        webp_dir=None if args.skip_webp else DEFAULT_WEBP_DIR,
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
