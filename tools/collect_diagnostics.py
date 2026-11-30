#!/usr/bin/env python3
"""Build a privacy-conscious diagnostic bundle for HBZ Launcher support.

Collects only: platform/version info, manifest version and hash, expected file
list, and (optionally) the tail of log files from --log-dir or %HBZ_LOG_DIR%.

Usage:
    py tools/collect_diagnostics.py --log-dir "%APPDATA%/HBZ Launcher/logs"
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path

try:
    from .hbz_common import load_json
except ImportError:  # running as a standalone script
    from hbz_common import load_json  # type: ignore[no-redef]

REDACT = re.compile(r"(?i)(token|password|passwd|secret|api[_-]?key)\s*[:=]\s*\S+")


def file_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def tail_lines(path: Path, limit: int = 200) -> list[str]:
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    return [REDACT.sub(r"\1=[REDACTED]", line) for line in lines[-limit:]]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", default="release-assets/manifest.json")
    parser.add_argument("--out-dir", default="diagnostics")
    parser.add_argument("--log-dir", default=os.environ.get("HBZ_LOG_DIR", ""))
    parser.add_argument("--log-lines", type=int, default=200)
    args = parser.parse_args()

    manifest_path = Path(args.manifest)
    manifest = load_json(manifest_path)
    report = {
        "createdUtc": datetime.now(timezone.utc).isoformat(),
        "platform": {
            "system": platform.system(),
            "release": platform.release(),
            "version": platform.version(),
            "machine": platform.machine(),
            "python": platform.python_version(),
        },
        "launcher": {
            "manifestVersion": manifest.get("launcherVersion"),
            "manifestSha256": file_sha256(manifest_path),
            "expectedFiles": sorted(manifest.get("files", {}).keys()),
        },
        "logs": {},
    }

    if args.log_dir:
        log_root = Path(args.log_dir)
        if log_root.is_dir():
            for log in sorted(log_root.rglob("*.log"))[:20]:
                report["logs"][str(log.relative_to(log_root))] = tail_lines(log, args.log_lines)
        else:
            report["logs"]["_error"] = [f"log directory not found: {log_root}"]

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    json_path = out_dir / f"diagnostic-{stamp}.json"
    zip_path = out_dir / f"diagnostic-{stamp}.zip"
    json_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.write(json_path, arcname=json_path.name)

    print(f"JSON: {json_path}")
    print(f"ZIP:  {zip_path}")
    print("No environment variables or credentials were collected.")


if __name__ == "__main__":
    main()
