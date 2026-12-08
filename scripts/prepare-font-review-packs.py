#!/usr/bin/env python3
"""Build local-only review ZIPs from an immutable upstream CPFONT release.

This only repackages generated assets. It never generates font binaries and
always labels the output as unapproved for Nooir distribution/installation.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import struct
import zipfile
import zlib
from pathlib import Path
from typing import Any


RELEASE_TAG = "sd-fonts-m1-b4-r14"
RELEASE_URL = f"https://github.com/crosspoint-reader/crosspoint-fonts/releases/tag/{RELEASE_TAG}"
MANIFEST_SHA256 = "7b6adaaede219a77260968c953257f9a907ddd2f205034cdb9b6b3d8b93065bb"
LICENSE_SHA256 = "ef1e25c2dc9f40a8c6db81073ed4633942a78c1d4e484dc52e198a5dc42cb4a6"
FAMILIES = ("Bitter", "NotoSerif")
NOTICE = (
    "Candidate-only review bundle. Not approved for Nooir distribution or direct installation.\n"
    "C3/S3 must accept exact compatibility, provenance, trust and package contracts first.\n"
)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def deterministic_member(archive: zipfile.ZipFile, name: str, data: bytes) -> None:
    info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = 3
    info.external_attr = 0o100644 << 16
    archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)


def prepare(source: Path, output: Path) -> dict[str, Any]:
    manifest_bytes = (source / "fonts.json").read_bytes()
    license_bytes = (source / "LICENSE").read_bytes()
    if sha256(manifest_bytes) != MANIFEST_SHA256:
        raise ValueError("Upstream fonts.json does not match the pinned release digest.")
    if sha256(license_bytes) != LICENSE_SHA256:
        raise ValueError("Upstream LICENSE does not match the pinned release digest.")
    manifest = json.loads(manifest_bytes)
    families = {item.get("name"): item for item in manifest.get("families", [])}
    output.mkdir(parents=True, exist_ok=True)
    results: list[dict[str, Any]] = []

    for family in FAMILIES:
        record = families.get(family)
        if not isinstance(record, dict) or not isinstance(record.get("files"), list):
            raise ValueError(f"Pinned upstream release is missing family {family}.")
        files: list[dict[str, Any]] = []
        font_bytes: dict[str, bytes] = {}
        for item in sorted(record["files"], key=lambda entry: entry.get("name", "")):
            name = item.get("name")
            if not isinstance(name, str) or Path(name).name != name or not name.startswith(f"{family}_") or not name.endswith(".cpfont"):
                raise ValueError(f"Invalid upstream filename for {family}.")
            data = (source / name).read_bytes()
            if len(data) != item.get("size") or zlib.crc32(data) & 0xFFFFFFFF != item.get("crc32"):
                raise ValueError(f"Size or CRC32 mismatch for {name}.")
            if data[:8] != b"CPFONT\x00\x00" or struct.unpack_from("<H", data, 8)[0] != 4:
                raise ValueError(f"{name} is not a valid CPFONT v4 candidate.")
            font_bytes[name] = data
            files.append({
                "name": name,
                "path": f".fonts/{family}/{name}",
                "size": len(data),
                "crc32": f"{zlib.crc32(data) & 0xFFFFFFFF:08x}",
                "sha256": sha256(data),
            })

        review_manifest = {
            "status": "candidate-only-not-for-distribution-or-installation",
            "format": "CrossPoint CPFONT v4; not an accepted Nooir resource catalog package",
            "family": family,
            "description": record.get("description", ""),
            "styles": record.get("styles", []),
            "scripts": record.get("scripts", []),
            "sourceRelease": RELEASE_URL,
            "sourceManifestSha256": MANIFEST_SHA256,
            "licenseFile": "LICENSE",
            "licenseSha256": LICENSE_SHA256,
            "compatibility": {
                "firmware": "pending C3/S3 acceptance",
                "deviceProfiles": "pending",
                "firmwareVersions": "pending",
            },
            "files": files,
        }
        review_bytes = (json.dumps(review_manifest, indent=2, sort_keys=True) + "\n").encode()
        archive_path = output / f"{family}-cpfont-v4-review-only.zip"
        with zipfile.ZipFile(archive_path, "w", allowZip64=False) as archive:
            deterministic_member(archive, "CANDIDATE-ONLY.txt", NOTICE.encode())
            deterministic_member(archive, "LICENSE", license_bytes)
            deterministic_member(archive, f"candidate-manifests/{family}.review.json", review_bytes)
            for file in files:
                deterministic_member(archive, file["path"], font_bytes[file["name"]])
        results.append({
            "family": family,
            "fontPayloadBytes": sum(item["size"] for item in files),
            "archiveBytes": archive_path.stat().st_size,
            "archiveSha256": sha256(archive_path.read_bytes()),
            "files": files,
        })

    index = {
        "status": "candidate-only-not-for-distribution-or-installation",
        "sourceRelease": RELEASE_URL,
        "sourceManifestSha256": MANIFEST_SHA256,
        "licenseSha256": LICENSE_SHA256,
        "families": results,
    }
    (output / "CANDIDATE-INDEX.json").write_text(json.dumps(index, indent=2, sort_keys=True) + "\n")
    return index


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True, help="Extracted sd-fonts-m1-b4-r14 release assets")
    parser.add_argument("--output-dir", type=Path, required=True, help="Local review output directory (keep outside public site assets)")
    args = parser.parse_args()
    source = args.source_dir.resolve(strict=True)
    output = args.output_dir.resolve()
    temp_root = Path("/tmp").resolve()
    if temp_root not in output.parents:
        parser.error("--output-dir must be a new child directory under /tmp; public/source paths are refused")
    if source == output or source in output.parents or output in source.parents:
        parser.error("--source-dir and --output-dir must be separate, non-overlapping trees")
    if output.exists():
        parser.error("--output-dir already exists; choose a new directory to avoid overwriting review data")
    result = prepare(source, output)
    print(json.dumps({"outputDir": str(args.output_dir), "families": [
        {key: value for key, value in family.items() if key != "files"}
        for family in result["families"]
    ]}, indent=2))


if __name__ == "__main__":
    main()
