#!/usr/bin/env python3
"""Build app.asar from the launcher/ source tree.

Requires Node.js + npx. No npm dependencies are vendored: @electron/asar is
fetched on demand by npx (same tool used to extract the shipped asar).

Usage:
    py tools/build_launcher.py
    py tools/build_launcher.py --output C:\\temp\\app.asar
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "launcher"


def run(command: list[str]) -> None:
    print("+", " ".join(command), flush=True)
    subprocess.run(command, cwd=ROOT, check=True, shell=False)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default=str(ROOT / "dist" / "app.asar"))
    parser.add_argument("--skip-verify", action="store_true")
    args = parser.parse_args()

    npx = shutil.which("npx") or (shutil.which("npx.cmd") if os.name == "nt" else None)
    if not npx:
        raise SystemExit("npx not found — install Node.js first")

    required = ["index.html", "main.js", "preload.js", "renderer.js", "styles.css", "package.json"]
    missing = [name for name in required if not (SOURCE / name).is_file()]
    if missing:
        raise SystemExit(f"launcher/ is incomplete, missing: {', '.join(missing)}")

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    run([npx, "--yes", "@electron/asar", "pack", str(SOURCE), str(output)])

    if not args.skip_verify:
        run([npx, "--yes", "@electron/asar", "list", str(output)])
        print(f"\nBuilt and listed OK: {output} ({output.stat().st_size} bytes)")
    else:
        print(f"\nBuilt: {output} ({output.stat().st_size} bytes)")

    print(
        "Next: back up the installed app.asar, replace it with this file, "
        "then start the launcher and use Journal -> Verify/Diagnostics buttons."
    )


if __name__ == "__main__":
    main()
