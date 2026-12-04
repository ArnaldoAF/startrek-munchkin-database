from pathlib import Path
import json
from PIL import Image
import pytest

from extractor.pipeline import process_single_card, run_pipeline

CARDS_ROOT = Path(r"C:\Git\startrek-munchkin-database\STAR TREK MUNCHKIN")


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_process_single_card_extracts_record_and_writes_webp(tmp_path: Path):
    out_img_dir = tmp_path / "public" / "cards"
    rec = process_single_card(
        CARDS_ROOT / "DOOR/DOOR-OPP-1701a.png",
        cards_root=CARDS_ROOT,
        webp_dir=out_img_dir,
    )
    assert rec["id"] == "door-opp-1701a"
    assert rec["name"] == "NCC-1701-A"
    assert rec["level"] == 9
    assert rec["treasures"] == 2
    assert rec["factions"] == ["federation"]
    assert rec["warnings"] == []

    webp_path = tmp_path / "public" / rec["image"]
    assert webp_path.exists()
    assert webp_path.stat().st_size < 100_000
    with Image.open(webp_path) as im:
        assert im.format == "WEBP"
        assert im.width == 460


@pytest.mark.skipif(not CARDS_ROOT.exists(), reason="Local card images required")
def test_run_pipeline_with_limit_writes_json_and_audit_report(tmp_path: Path):
    data_dir = tmp_path / "data"
    webp_dir = tmp_path / "public" / "cards"
    summary = run_pipeline(
        cards_root=CARDS_ROOT,
        output_json=data_dir / "cards.json",
        audit_json=data_dir / "audit_report.json",
        webp_dir=webp_dir,
        limit=4,
        workers=2,
    )
    assert summary["total_cards"] == 4
    cards = json.loads((data_dir / "cards.json").read_text(encoding="utf-8"))
    assert len(cards) == 4
    audit = json.loads((data_dir / "audit_report.json").read_text(encoding="utf-8"))
    assert audit["total_cards"] == 4
    assert "by_deck" in audit
