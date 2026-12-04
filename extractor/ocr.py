from __future__ import annotations

import csv
import io
import os
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps

TESSERACT_EXE = Path(os.environ.get("TESSERACT_EXE", r"C:\Program Files\Tesseract-OCR\tesseract.exe"))


def _parse_tsv(tsv_text: str) -> tuple[str, float]:
    reader = csv.DictReader(io.StringIO(tsv_text), delimiter="\t", quoting=csv.QUOTE_NONE)
    paragraphs: dict[tuple[int, int], dict[int, list[str]]] = {}
    confs: list[float] = []

    for row in reader:
        text = (row.get("text") or "").strip()
        if not text:
            continue
        try:
            conf = float(row.get("conf") or -1)
        except ValueError:
            conf = -1.0
        if conf >= 0:
            confs.append(conf)

        key_par = (int(row.get("block_num") or 0), int(row.get("par_num") or 0))
        line_num = int(row.get("line_num") or 0)
        paragraphs.setdefault(key_par, {}).setdefault(line_num, []).append(text)

    par_strings: list[str] = []
    for key_par in sorted(paragraphs):
        lines = paragraphs[key_par]
        line_strings = [" ".join(lines[ln]) for ln in sorted(lines)]
        par_strings.append("\n".join(line_strings))

    avg_conf = sum(confs) / len(confs) if confs else 0.0
    return "\n\n".join(par_strings).strip(), avg_conf


def ocr_image(
    img: Image.Image,
    psm: int = 6,
    whitelist: str | None = None,
    scale: int = 1,
    pad: int = 16,
) -> tuple[str, float]:
    """Run Tesseract OCR on a PIL Image in-memory and return (text, mean_confidence)."""
    work = img.convert("RGB")
    if scale > 1:
        work = work.resize((work.width * scale, work.height * scale), Image.Resampling.BICUBIC)
    if pad > 0:
        work = ImageOps.expand(work, border=pad, fill=(255, 255, 255))

    buf = io.BytesIO()
    work.save(buf, format="PNG")

    cmd = [
        str(TESSERACT_EXE),
        "stdin",
        "stdout",
        "-l",
        "eng",
        "--psm",
        str(psm),
    ]
    if whitelist:
        cmd.extend(["-c", f"tessedit_char_whitelist={whitelist}"])
    cmd.append("tsv")

    res = subprocess.run(cmd, input=buf.getvalue(), capture_output=True, check=False)
    if res.returncode != 0:
        return "", 0.0
    return _parse_tsv(res.stdout.decode("utf-8", errors="replace"))


def ocr_digits(img: Image.Image) -> tuple[int | None, float]:
    """Extract an integer value from an isolated black-on-white badge image."""
    gray = np.array(img.convert("L"))
    ys, xs = np.where(gray < 128)
    if len(ys) < 15:
        return None, 0.0

    y0, y1 = max(0, int(ys.min()) - 4), min(gray.shape[0], int(ys.max()) + 5)
    x0, x1 = max(0, int(xs.min()) - 4), min(gray.shape[1], int(xs.max()) + 5)
    cropped = Image.fromarray(gray[y0:y1, x0:x1]).convert("RGB")

    # Smooth LANCZOS scaling helps Tesseract segment tightly spaced outlined digits (e.g. 300, 500)
    for psm in (7, 8, 13, 10):
        txt, conf = ocr_image(cropped, psm=psm, whitelist="0123456789", scale=3, pad=28)
        digits = "".join(ch for ch in txt if ch.isdigit())
        if digits:
            return int(digits), conf
    return None, 0.0
