#!/usr/bin/env python3
"""Download the patched app.asar from the release and install it safely.

The script verifies SHA-256 from release-assets/manifest.json before replacing
anything, keeps a .bak copy and prints a rollback command.

Usage:
    py tools/apply_asar_patch.py --dry-run
    py tools/apply_asar_patch.py --install-dir "C:\\Program Files\\HBZ Launcher"
"""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path

try:
    from .download_assets import download_one
    from .hbz_common import load_json, logical_to_asset
except ImportError:  # standalone script
    from download_assets import download_one  # type: ignore[no-redef]
    from hbz_common import load_json, logical_to_asset  # type: ignore[no-redef]

ASAR_LOGICAL = "launcher/app.asar"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", default="release-assets/manifest.json")
    parser.add_argument("--install-dir", default=r"C:\Program Files\HBZ Launcher")
    parser.add_argument("--cache-dir", default=".cache")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    manifest = load_json(args.manifest)
    entry = manifest.get("files", {}).get(ASAR_LOGICAL)
    if not entry:
        raise SystemExit(f"Манифест не содержит {ASAR_LOGICAL} — сначала обнови его через sync_manifest.py")

    url = f"{manifest['baseUrl'].rstrip('/')}/{logical_to_asset(ASAR_LOGICAL)}"
    target = Path(args.cache_dir) / ASAR_LOGICAL
    install = Path(args.install_dir) / "resources" / "app.asar"

    print(f"URL:       {url}")
    print(f"SHA-256:   {entry['sha256']}")
    print(f"Size:      {entry['size']} bytes")
    print(f"Install:   {install}")

    if args.dry_run:
        print("DRY RUN — файлы не изменены")
        return

    if not install.parent.is_dir():
        raise SystemExit(f"Папка установки не найдена: {install.parent}")

    status = download_one(url, target, int(entry["size"]), entry["sha256"])
    print(f"Download:  {status} -> {target}")

    backup = install.with_name("app.asar.bak")
    if not backup.exists():
        shutil.copy2(install, backup)
        print(f"Backup:    {backup}")
    else:
        print(f"Backup:    уже есть {backup}")

    shutil.copy2(target, install)
    print("Patched OK.")
    print(f"Откат: Copy-Item '{backup}' '{install}' -Force")


if __name__ == "__main__":
    main()
