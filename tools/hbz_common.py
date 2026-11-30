"""Shared helpers for HBZ Launcher release tooling.

No third-party dependencies: Python 3.10+ standard library only.
"""

from __future__ import annotations

import json
import time
import urllib.request
from pathlib import Path

API_ROOT = "https://api.github.com"
PREFIXES = ("java", "loader", "modpacks", "launcher", "minecraft")


def asset_to_logical(name: str) -> str:
    """Convert a release asset name to the path used in manifest.json."""
    if "__" in name:
        prefix, rest = name.split("__", 1)
        if prefix in PREFIXES:
            return f"{prefix}/{rest}"
    return name


def logical_to_asset(path: str) -> str:
    """Convert a manifest.json path back to a release asset name."""
    parts = path.split("/", 1)
    if len(parts) == 2 and parts[0] in PREFIXES:
        return f"{parts[0]}__{parts[1]}"
    return path


def release_base_url(repo: str, tag: str) -> str:
    return f"https://github.com/{repo}/releases/download/{tag}"


def version_from_tag(tag: str) -> str:
    return tag[4:] if tag.startswith("hbz-") else tag


def fetch_release(repo: str, tag: str) -> dict:
    # Cache buster: GitHub's public API can serve a stale release asset list
    # for a short while after an upload.
    url = f"{API_ROOT}/repos/{repo}/releases/tags/{tag}?t={time.time_ns()}"
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": "hbz-release-tools/1.0",
            "Accept": "application/vnd.github+json",
        },
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def asset_sha256(asset: dict) -> str:
    digest = asset.get("digest") or ""
    return digest.split(":", 1)[1] if ":" in digest else ""


def load_json(path: str | Path) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def write_json(path: str | Path, data: dict) -> None:
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with target.open("w", encoding="utf-8", newline="\n") as handle:
        json.dump(data, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
