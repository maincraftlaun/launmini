#!/usr/bin/env python3
"""Optional MCP server for HBZ Launcher release assets.

Install dependency first:
    py -m pip install mcp

Then register it in your MCP client (see mcp-config.example.json).

Tools:
    list_modpacks          - names and sizes from release-assets/manifest.json
    validate_manifest_data - local consistency check of manifest + SHA256SUMS
    describe_update        - version and hashes of the launcher installers
"""

from __future__ import annotations

from pathlib import Path

from mcp.server.fastmcp import FastMCP

try:
    from .hbz_common import load_json
except ImportError:  # running as a standalone script
    from hbz_common import load_json  # type: ignore[no-redef]

mcp = FastMCP("hbz-assets")
ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "release-assets" / "manifest.json"
CHECKSUMS = ROOT / "SHA256SUMS"
UPDATE = ROOT / "update-manifest.json"


@mcp.tool()
def list_modpacks() -> list[str]:
    """Return modpack paths with their sizes in MiB."""
    files = load_json(MANIFEST).get("files", {})
    return [
        f"{path} — {entry['size'] / 1024 / 1024:.1f} MiB"
        for path, entry in sorted(files.items())
        if path.startswith("modpacks/")
    ]


@mcp.tool()
def validate_manifest_data() -> str:
    """Run the same local validation as tools/validate_manifest.py."""
    import subprocess
    import sys

    result = subprocess.run(
        [sys.executable, str(ROOT / "tools" / "validate_manifest.py")],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    return (result.stdout + result.stderr).strip() or f"exit={result.returncode}"


@mcp.tool()
def describe_update() -> dict:
    """Return version, published date and installer/portable checksums."""
    return load_json(UPDATE)


if __name__ == "__main__":
    mcp.run()
