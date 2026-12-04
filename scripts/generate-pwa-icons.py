#!/usr/bin/env python3
"""Generate deterministic, dependency-free Nooir PWA PNG icons."""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / "public" / "icons"
PAPER = (242, 239, 231, 255)
MOSS = (65, 72, 59, 255)


def png_chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)


def segment_distance(x: float, y: float, ax: float, ay: float, bx: float, by: float) -> float:
    dx, dy = bx - ax, by - ay
    length = dx * dx + dy * dy
    if length == 0:
        return math.hypot(x - ax, y - ay)
    t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / length))
    return math.hypot(x - (ax + t * dx), y - (ay + t * dy))


def render(size: int) -> bytes:
    scale = 3
    side = size * scale
    pixels = bytearray(side * side * 4)
    radius, pad = side * 0.18, side * 0.145
    x0, y0, x1, y1 = pad, pad, side - pad, side - pad
    stroke = side * 0.066
    white = (242, 239, 231, 255)

    for y in range(side):
        for x in range(side):
            cx = min(max(x + 0.5, x0 + radius), x1 - radius)
            cy = min(max(y + 0.5, y0 + radius), y1 - radius)
            rounded = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= radius * radius
            color = MOSS if rounded else PAPER
            nx, ny = (x + 0.5) / side, (y + 0.5) / side
            n_stroke = min(
                segment_distance(nx, ny, 0.365, 0.675, 0.365, 0.325),
                segment_distance(nx, ny, 0.365, 0.325, 0.635, 0.675),
                segment_distance(nx, ny, 0.635, 0.675, 0.635, 0.325),
            )
            if rounded and n_stroke <= stroke / side / 2:
                color = white
            at = (y * side + x) * 4
            pixels[at:at + 4] = bytes(color)

    # Box-filter 3× supersampling for crisp rounded corners at every size.
    out = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            sums = [0, 0, 0, 0]
            for sy in range(scale):
                for sx in range(scale):
                    at = (((y * scale + sy) * side) + x * scale + sx) * 4
                    for channel in range(4):
                        sums[channel] += pixels[at + channel]
            at = (y * size + x) * 4
            out[at:at + 4] = bytes((value // (scale * scale) for value in sums))

    rows = b"".join(b"\0" + out[y * size * 4:(y + 1) * size * 4] for y in range(size))
    return b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + png_chunk(b"IDAT", zlib.compress(rows, 9)) + png_chunk(b"IEND", b"")


for filename, size in (("apple-touch-icon.png", 180), ("nooir-192.png", 192), ("nooir-512.png", 512)):
    (ROOT / filename).write_bytes(render(size))
