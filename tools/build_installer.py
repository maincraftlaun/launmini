#!/usr/bin/env python3
"""Build the full HBZ Launcher 1.1.6 NSIS installer.

Steps: build app.asar -> assemble portable folder -> compile installer.nsi
with NSIS 3.13. The Electron runtime is reused from the installed 1.1.5 copy.

Usage:
    py tools/build_installer.py
    py tools/build_installer.py --skip-asar
"""

from __future__ import annotations

import argparse
import glob
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NSI = ROOT / "build" / "installer.nsi"
DEFAULT_RUNTIME = Path(r"C:\Program Files\HBZ Launcher")


def find_makensis() -> str | None:
    candidates = [
        r"C:\Program Files\NSIS\makensis.exe",
        r"C:\Program Files (x86)\NSIS\makensis.exe",
    ]
    for path in candidates:
        if Path(path).is_file():
            return path
    for root in (r"C:\Program Files", r"C:\Program Files (x86)"):
        matches = glob.glob(os.path.join(root, "NSIS*", "makensis.exe"))
        if matches:
            return matches[0]
    return None


def run(command: list[str]) -> None:
    print("+", " ".join(command), flush=True)
    subprocess.run(command, cwd=ROOT, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-dir", default=str(DEFAULT_RUNTIME))
    parser.add_argument("--skip-asar", action="store_true")
    parser.add_argument("--output", default=str(ROOT / "dist" / "HBZ_Launcher_Setup_1.1.6.exe"))
    args = parser.parse_args()

    makensis = find_makensis()
    if not makensis:
        raise SystemExit("makensis.exe not found — install NSIS 3 from https://nsis.sourceforge.io/")

    portable = ROOT / "dist" / "HBZ-Launcher-portable"
    if not args.skip_asar:
        run([sys.executable, str(ROOT / "tools" / "build_launcher.py")])
    run([
        sys.executable,
        str(ROOT / "tools" / "package_launcher.py"),
        "--runtime-dir", args.runtime_dir,
        "--output", str(portable),
    ])

    version = "1.1.6"
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)

    # NSI writes to ../..\dist\HBZ_Launcher_Setup_${APP_VERSION}.exe
    run([
        makensis,
        f"/DAPP_VERSION={version}",
        f"/DSOURCE_DIR={portable}",
        str(NSI),
    ])

    expected = ROOT / "dist" / f"HBZ_Launcher_Setup_{version}.exe"
    if expected.exists():
        if expected.resolve() != output.resolve():
            expected.replace(output)
    if not output.is_file():
        raise SystemExit(f"Installer was not produced: {output}")
    print(f"\nInstaller: {output} ({output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
