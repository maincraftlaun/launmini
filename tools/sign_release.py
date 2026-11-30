#!/usr/bin/env python3
r"""Sign release binaries with Authenticode (optional, needs a certificate).

No certificate is bundled with the repository. Provide either:
  --thumbprint  SHA-1 of a certificate in CurrentUser\\My
  --pfx         path to a PFX file, with password in an env var (never in argv)

Usage:
    py tools/sign_release.py --dry-run --file dist/HBZ-Launcher-portable/HBZ\ Launcher.exe
    py tools/sign_release.py --file <exe> --thumbprint <SHA1>
"""

from __future__ import annotations

import argparse
import glob
import os
import subprocess
from pathlib import Path


def find_signtool() -> str | None:
    patterns = [
        r"C:\Program Files (x86)\Windows Kits\10\bin\*\x64\signtool.exe",
        r"C:\Program Files\Windows Kits\10\bin\*\x64\signtool.exe",
    ]
    for pattern in patterns:
        matches = sorted(glob.glob(pattern))
        if matches:
            return matches[-1]
    return None


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", required=True)
    parser.add_argument("--thumbprint")
    parser.add_argument("--pfx")
    parser.add_argument("--password-env", default="HBZ_SIGNING_PASSWORD")
    parser.add_argument(
        "--timestamp-url",
        default="http://timestamp.digicert.com",
    )
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    target = Path(args.file)
    if not target.is_file():
        raise SystemExit(f"File not found: {target}")

    signtool = find_signtool()
    if not signtool and not args.dry_run:
        raise SystemExit("signtool.exe not found — install Windows SDK (Windows Kits 10)")

    command = [signtool or "signtool.exe", "sign", "/fd", "SHA256"]
    if args.thumbprint:
        command += ["/sha1", args.thumbprint]
    elif args.pfx:
        password = os.environ.get(args.password_env)
        if not password and not args.dry_run:
            raise SystemExit(f"Set {args.password_env} with the PFX password")
        command += ["/f", args.pfx]
        if password:
            command += ["/p", password]
    else:
        raise SystemExit("Provide --thumbprint or --pfx")

    command += ["/tr", args.timestamp_url, "/td", "SHA256", str(target)]

    printable = [c if c != os.environ.get(args.password_env) else "***" for c in command]
    print("+", " ".join(printable))
    if args.dry_run:
        print("DRY RUN — nothing was signed")
        return

    subprocess.run(command, check=True)
    subprocess.run([signtool, "verify", "/pa", "/v", str(target)], check=True)
    print(f"Signed and verified: {target}")


if __name__ == "__main__":
    main()
