#!/usr/bin/env python3
"""Resume-capable downloader for HBZ Launcher release assets.

Features:
  * reads release-assets/manifest.json;
  * resumes via HTTP Range using .part files;
  * verifies size and SHA-256 before renaming;
  * retries transient network errors.

Usage:
    py tools/download_assets.py --dest .cache
    py tools/download_assets.py --only "java/*" --only "minecraft-bundle.zip"
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import time
import urllib.error
import urllib.request
from pathlib import Path

try:
    from .hbz_common import load_json, logical_to_asset
except ImportError:  # running as a standalone script
    from hbz_common import load_json, logical_to_asset  # type: ignore[no-redef]


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify(path: Path, size: int, sha: str) -> bool:
    return path.is_file() and path.stat().st_size == size and sha256_of(path) == sha


def download_one(url: str, target: Path, size: int, sha: str, attempts: int = 3) -> str:
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_name(target.name + ".part")

    if verify(target, size, sha):
        return "cached"

    if part.exists():
        if part.stat().st_size > size:
            part.unlink()
        elif part.stat().st_size == size:
            if verify(part, size, sha):
                part.replace(target)
                return "resumed-complete"
            part.unlink()

    offset = part.stat().st_size if part.exists() else 0
    last_error: Exception | None = None
    for attempt in range(1, attempts + 1):
        try:
            headers = {"User-Agent": "hbz-downloader/1.0"}
            if offset:
                headers["Range"] = f"bytes={offset}-"
            request = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(request, timeout=60) as response:
                status = getattr(response, "status", response.getcode())
                if offset and status != 206:
                    # Server ignored Range: restart from scratch.
                    offset = 0
                    mode = "wb"
                else:
                    mode = "ab"
                with part.open(mode) as handle:
                    while chunk := response.read(1024 * 1024):
                        handle.write(chunk)
            if not verify(part, size, sha):
                raise ValueError(f"verification failed (size={part.stat().st_size}, expected={size})")
            part.replace(target)
            return "resumed" if offset else "downloaded"
        except urllib.error.HTTPError as error:
            if error.code == 416 and offset == size:
                if verify(part, size, sha):
                    part.replace(target)
                    return "resumed-complete"
            last_error = error
            offset = part.stat().st_size if part.exists() else 0
        except (OSError, ValueError, urllib.error.URLError) as error:
            last_error = error
            offset = part.stat().st_size if part.exists() else 0
        if attempt < attempts:
            time.sleep(2 ** (attempt - 1))

    raise SystemExit(f"Failed to download {url}: {last_error}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", default="release-assets/manifest.json")
    parser.add_argument("--dest", default=".cache")
    parser.add_argument("--only", action="append", default=[], help="fnmatch pattern, repeatable")
    parser.add_argument("--exclude", action="append", default=[], help="fnmatch pattern, repeatable")
    args = parser.parse_args()

    manifest = load_json(args.manifest)
    base = manifest["baseUrl"].rstrip("/")
    dest = Path(args.dest)

    for logical, entry in sorted(manifest["files"].items()):
        if args.only and not any(fnmatch.fnmatch(logical, p) for p in args.only):
            continue
        if any(fnmatch.fnmatch(logical, p) for p in args.exclude):
            continue
        url = f"{base}/{logical_to_asset(logical)}"
        status = download_one(url, dest / logical, int(entry["size"]), entry["sha256"])
        print(f"[{status}] {logical}")


if __name__ == "__main__":
    main()
