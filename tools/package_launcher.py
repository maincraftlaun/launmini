#!/usr/bin/env python3
"""Assemble a portable launcher build from the installed Electron runtime.

We do not have the original electron-builder config, so this script reuses the
runtime files already shipped with version 1.1.5 and swaps in our app.asar.

Usage:
    py tools/package_launcher.py
    py tools/package_launcher.py --zip
"""

from __future__ import annotations

import argparse
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_RUNTIME = Path(r"C:\Program Files\HBZ Launcher")

SKIP_NAMES = {"app.asar.bak"}


def copy_tree(src: Path, dst: Path) -> None:
    dst.mkdir(parents=True, exist_ok=True)
    for item in src.iterdir():
        if item.name in SKIP_NAMES:
            continue
        target = dst / item.name
        if item.is_dir():
            copy_tree(item, target)
        else:
            shutil.copy2(item, target)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-dir", default=str(DEFAULT_RUNTIME))
    parser.add_argument("--asar", default=str(ROOT / "dist" / "app.asar"))
    parser.add_argument("--output", default=str(ROOT / "dist" / "HBZ-Launcher-portable"))
    parser.add_argument("--zip", action="store_true")
    args = parser.parse_args()

    runtime = Path(args.runtime_dir)
    asar = Path(args.asar)
    output = Path(args.output)
    if not runtime.is_dir():
        raise SystemExit(f"Runtime not found: {runtime}")
    if not asar.is_file():
        raise SystemExit(f"app.asar not found: {asar} (run tools/build_launcher.py first)")

    if output.exists():
        shutil.rmtree(output)
    copy_tree(runtime, output)
    shutil.copy2(asar, output / "resources" / "app.asar")
    print(f"Portable build: {output}")

    if args.zip:
        archive = output.with_suffix(".zip")
        if archive.exists():
            archive.unlink()
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
            for path in sorted(output.rglob("*")):
                if path.is_file():
                    bundle.write(path, path.relative_to(output.parent))
        print(f"ZIP: {archive} ({archive.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
