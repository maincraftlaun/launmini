#!/usr/bin/env python3
"""Verify downloaded HBZ Launcher files against release-assets/manifest.json.

Usage:
    py tools/verify_assets.py --dest .cache
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
from pathlib import Path

try:
    from .hbz_common import load_json
except ImportError:  # running as a standalone script
    from hbz_common import load_json  # type: ignore[no-redef]


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", default="release-assets/manifest.json")
    parser.add_argument("--dest", default=".cache")
    parser.add_argument("--only", action="append", default=[], help="fnmatch pattern, repeatable")
    args = parser.parse_args()

    manifest = load_json(args.manifest)
    dest = Path(args.dest)
    errors: list[str] = []
    verified = 0

    for logical, entry in sorted(manifest.get("files", {}).items()):
        if args.only and not any(fnmatch.fnmatch(logical, p) for p in args.only):
            continue
        path = dest / logical
        if not path.is_file():
            errors.append(f"MISSING  {logical}")
            continue
        size = path.stat().st_size
        if size != int(entry["size"]):
            errors.append(f"SIZE     {logical}: {size} != {entry['size']}")
            continue
        sha = sha256_of(path)
        if sha != entry["sha256"]:
            errors.append(f"SHA256   {logical}: {sha} != {entry['sha256']}")
            continue
        verified += 1

    for error in errors:
        print(error)
    if errors:
        raise SystemExit(f"Verification failed: {len(errors)} problem(s)")
    print(f"OK: {verified} file(s) verified in {dest}")


if __name__ == "__main__":
    main()
