#!/usr/bin/env python3
"""Write a deterministic synthetic RGBA raster for Android/browser parity."""

from __future__ import annotations

import binascii
import struct
import zlib
from pathlib import Path


def chunk(kind: bytes, payload: bytes) -> bytes:
    return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", binascii.crc32(kind + payload) & 0xFFFFFFFF)


def main() -> None:
    width, height = 613, 1017
    raw = bytearray()
    alphas = (0, 48, 96, 144, 192, 255)
    for y in range(height):
        raw.append(0)  # PNG filter: None
        for x in range(width):
            red = (x * 7 + y * 3) & 0xFF
            green = (x * 2 + y * 11) & 0xFF
            blue = (x * 13 + y) & 0xFF
            alpha = alphas[((x // 17) + (y // 29)) % len(alphas)]
            if (x // 73 + y // 61) % 4 == 0:
                alpha = (alpha + 127) & 0xFF
            raw.extend((red, green, blue, alpha))
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    target = Path(__file__).resolve().parents[1] / "tests/fixtures/hub-alpha-source-v1.png"
    target.write_bytes(png)
    print(f"Wrote synthetic transparent fixture: {target} ({len(png)} bytes)")


if __name__ == "__main__":
    main()
