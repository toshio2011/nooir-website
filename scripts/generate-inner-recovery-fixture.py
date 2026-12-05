#!/usr/bin/env python3
"""Create the small, deterministic grayscale source used by Android/browser recovery parity."""

from __future__ import annotations

import json
import pathlib
import struct
import zlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests" / "fixtures"
WIDTH, HEIGHT = 1200, 2200
# The pinned Android first pass maps the synthetic upper tier to this
# full-resolution source rectangle at its 490x900 analysis scale.
ROW = {"left": 0, "top": 0, "right": WIDTH, "bottom": 1443}


def chunk(name: bytes, payload: bytes) -> bytes:
    return struct.pack(">I", len(payload)) + name + payload + struct.pack(">I", zlib.crc32(name + payload) & 0xFFFFFFFF)


def main() -> None:
    pixels = bytearray([255]) * (WIDTH * HEIGHT)

    # A two-pixel gutter away from the exact full-page sampling center falls
    # between coarse 490x900 analysis samples, while aligning to one clean
    # pixel in Android's bounded 600x700 second look.
    # It is intentional synthetic geometry, not artwork from a published book.
    for y in range(0, 1400):
        for x in range(WIDTH):
            if 604 <= x < 606:
                continue
            panel = 0 if x < 604 else 1
            local_x = x if panel == 0 else x - 606
            cell = (local_x // 31 * 7 + y // 43 * 11 + (local_x // 137 + y // 89) * 13) % 7
            value = 44 + cell * 20
            # A few broken angular lines give the detector edges and varied
            # luminance without crossing the narrow clean center gutter.
            if ((local_x + 2 * y) % 173 < 5) and (local_x // 173) % 4 != 0:
                value = max(24, value - 28)
            pixels[y * WIDTH + x] = value

    # A distinct full-width horizontal seam makes the first page pass accept a
    # tall top tier. A broad lower region ensures that tier remains >50% high.
    for y in range(1400, 1430):
        start = y * WIDTH
        pixels[start:start + WIDTH] = b"\xff" * WIDTH
    for y in range(1430, HEIGHT - 30):
        for x in range(WIDTH):
            cell = (x // 41 * 9 + y // 47 * 5 + x // 113 * y // 127) % 6
            pixels[y * WIDTH + x] = 55 + cell * 23

    scanlines = b"".join(b"\x00" + pixels[y * WIDTH:(y + 1) * WIDTH] for y in range(HEIGHT))
    image = b"\x89PNG\r\n\x1a\n"
    image += chunk(b"IHDR", struct.pack(">2I5B", WIDTH, HEIGHT, 8, 0, 0, 0, 0))
    image += chunk(b"IDAT", zlib.compress(scanlines, 9))
    image += chunk(b"IEND", b"")
    FIXTURES.mkdir(parents=True, exist_ok=True)
    (FIXTURES / "hub-inner-recovery-source-v1.png").write_bytes(image)
    (FIXTURES / "hub-inner-recovery-source-v1.json").write_text(json.dumps({
        "hubCommit": "b5edb30235bdf7bb431b03434e708ee856158dbb",
        "width": WIDTH,
        "height": HEIGHT,
        "recoveryRow": ROW,
        "license": "synthetic-original",
    }, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
