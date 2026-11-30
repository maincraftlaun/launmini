#!/usr/bin/env python3
"""Regenerate release manifest, update manifest and SHA256SUMS from GitHub release metadata.

Usage:
    py tools/sync_manifest.py --repo maincraftlaun/launmini --tag hbz-1.1.5

The manifest itself is excluded from SHA256SUMS to avoid a self-referential hash.
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path

try:
    from .hbz_common import (
        asset_sha256,
        asset_to_logical,
        fetch_release,
        release_base_url,
        version_from_tag,
        write_json,
    )
except ImportError:  # running as a standalone script
    from hbz_common import (  # type: ignore[no-redef]
        asset_sha256,
        asset_to_logical,
        fetch_release,
        release_base_url,
        version_from_tag,
        write_json,
    )


def descriptor(asset: dict) -> dict:
    return {
        "name": asset["name"],
        "sha256": asset_sha256(asset),
        "size": int(asset["size"]),
        "url": asset["browser_download_url"],
    }


def find_asset(assets: list[dict], predicate, description: str) -> dict:
    for asset in assets:
        if predicate(asset["name"]):
            return asset
    raise SystemExit(f"Required asset not found in release: {description}")


def version_tuple(name: str) -> tuple[int, ...]:
    match = re.search(r"Setup_(\d+(?:\.\d+)*)\.exe$", name)
    if not match:
        return (0,)
    return tuple(int(part) for part in match.group(1).split("."))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", default="maincraftlaun/launmini")
    parser.add_argument("--tag", default="hbz-1.1.5")
    parser.add_argument("--manifest", default="release-assets/manifest.json")
    parser.add_argument("--checksums", default="SHA256SUMS")
    parser.add_argument("--update-manifest", default="update-manifest.json")
    parser.add_argument(
        "--version",
        default=None,
        help="Override launcherVersion (default: newest HBZ_Launcher_Setup_X.Y.Z.exe in the release)",
    )
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    release = fetch_release(args.repo, args.tag)
    assets = [a for a in release["assets"] if a.get("state") == "uploaded"]

    installers = [
        a for a in assets
        if a["name"].startswith("HBZ_Launcher_Setup_") and a["name"].endswith(".exe")
    ]
    if not installers:
        raise SystemExit("No HBZ_Launcher_Setup_*.exe asset in release")
    installer_asset = max(installers, key=lambda a: version_tuple(a["name"]))
    version = args.version or ".".join(str(v) for v in version_tuple(installer_asset["name"]))
    if version == "0":
        version = version_from_tag(args.tag)

    files: dict[str, dict] = {}
    checksum_lines: list[str] = []
    for asset in sorted(assets, key=lambda a: a["name"]):
        sha = asset_sha256(asset)
        size = int(asset["size"])
        if not sha:
            raise SystemExit(f"Asset without sha256 digest: {asset['name']}")
        # The published manifest describes the other assets; never list itself.
        if asset["name"] != "manifest.json":
            checksum_lines.append(f"{sha}  {asset['name']}\n")
            files[asset_to_logical(asset["name"])] = {"sha256": sha, "size": size}

    manifest = {
        "baseUrl": release_base_url(args.repo, args.tag),
        "launcherVersion": version,
        "files": dict(sorted(files.items())),
    }
    update_manifest = {
        "version": version,
        "tag": args.tag,
        "publishedAt": release.get("published_at"),
        "releaseUrl": release["html_url"],
        "installer": descriptor(installer_asset),
        "portable": descriptor(
            find_asset(
                assets,
                lambda n: n.startswith("launcher__") and n.endswith(".exe"),
                "portable EXE",
            )
        ),
    }

    if args.dry_run:
        print("--- release-assets/manifest.json ---")
        print(write_json_dry(manifest))
        print("--- update-manifest.json ---")
        print(write_json_dry(update_manifest))
        print("--- SHA256SUMS ---")
        print("".join(checksum_lines))
        return

    write_json(args.manifest, manifest)
    write_json(args.update_manifest, update_manifest)
    checksums = Path(args.checksums)
    checksums.parent.mkdir(parents=True, exist_ok=True)
    with checksums.open("w", encoding="utf-8", newline="\n") as handle:
        handle.writelines(checksum_lines)

    print(f"manifest:       {args.manifest} ({len(files)} files)")
    print(f"update manifest:{args.update_manifest}")
    print(f"checksums:      {args.checksums} ({len(checksum_lines)} assets)")


def write_json_dry(data: dict) -> str:
    import json

    return json.dumps(data, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    main()
