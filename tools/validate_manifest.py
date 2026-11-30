#!/usr/bin/env python3
"""Validate manifest.json locally and, optionally, against a GitHub release.

Usage:
    py tools/validate_manifest.py
    py tools/validate_manifest.py --check-remote --repo maincraftlaun/launmini --tag hbz-1.1.5
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

try:
    from .hbz_common import (
        asset_sha256,
        asset_to_logical,
        fetch_release,
        load_json,
        logical_to_asset,
    )
except ImportError:  # running as a standalone script
    from hbz_common import (  # type: ignore[no-redef]
        asset_sha256,
        asset_to_logical,
        fetch_release,
        load_json,
        logical_to_asset,
    )

HEX64 = re.compile(r"^[0-9a-f]{64}$")


def local_errors(manifest_path: str, checksums_path: str) -> list[str]:
    errors: list[str] = []
    manifest = load_json(manifest_path)

    for key in ("baseUrl", "launcherVersion", "files"):
        if key not in manifest:
            errors.append(f"manifest: missing top-level key '{key}'")
    files = manifest.get("files")
    if not isinstance(files, dict) or not files:
        errors.append("manifest: 'files' must be a non-empty object")
        return errors

    checksums: dict[str, str] = {}
    sums_path = Path(checksums_path)
    if sums_path.exists():
        for line in sums_path.read_text(encoding="utf-8").splitlines():
            parts = line.split("  ", 1)
            if len(parts) == 2:
                checksums[parts[1].strip()] = parts[0].strip()
    else:
        errors.append(f"checksums: file not found: {checksums_path}")

    for logical, entry in sorted(files.items()):
        sha = entry.get("sha256") if isinstance(entry, dict) else None
        size = entry.get("size") if isinstance(entry, dict) else None
        if not isinstance(sha, str) or not HEX64.match(sha):
            errors.append(f"{logical}: invalid or missing sha256")
        if not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            errors.append(f"{logical}: invalid or missing size")
        asset = logical_to_asset(logical)
        expected_sha = checksums.get(asset)
        if expected_sha is None:
            errors.append(f"{logical}: no SHA256SUMS entry for '{asset}'")
        elif isinstance(sha, str) and expected_sha != sha:
            errors.append(f"{logical}: sha256 mismatch with SHA256SUMS")
    return errors


def remote_errors(repo: str, tag: str, manifest_path: str) -> list[str]:
    errors: list[str] = []
    manifest = load_json(manifest_path)
    release = fetch_release(repo, tag)
    expected: dict[str, dict] = {}
    for asset in release["assets"]:
        if asset.get("state") != "uploaded" or asset["name"] == "manifest.json":
            continue
        expected[asset_to_logical(asset["name"])] = {
            "sha256": asset_sha256(asset),
            "size": int(asset["size"]),
        }

    actual = manifest.get("files", {})
    for logical in sorted(set(expected) | set(actual)):
        if logical not in expected:
            errors.append(f"{logical}: present in manifest but not in release {tag}")
            continue
        if logical not in actual:
            errors.append(f"{logical}: present in release but missing from manifest")
            continue
        for field in ("sha256", "size"):
            if actual[logical].get(field) != expected[logical][field]:
                errors.append(
                    f"{logical}: {field} mismatch "
                    f"(manifest={actual[logical].get(field)}, release={expected[logical][field]})"
                )
    return errors


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", default="release-assets/manifest.json")
    parser.add_argument("--checksums", default="SHA256SUMS")
    parser.add_argument("--check-remote", action="store_true")
    parser.add_argument("--repo", default="maincraftlaun/launmini")
    parser.add_argument("--tag", default="hbz-1.1.5")
    args = parser.parse_args()

    errors = local_errors(args.manifest, args.checksums)
    if args.check_remote:
        errors.extend(remote_errors(args.repo, args.tag, args.manifest))

    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(f"Validation failed: {len(errors)} error(s)")
    print(f"OK: {args.manifest} and {args.checksums} are consistent")


if __name__ == "__main__":
    main()
