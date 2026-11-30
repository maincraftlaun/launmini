import json
import re
import unittest
from pathlib import Path

from tools.sync_manifest import version_tuple

ROOT = Path(__file__).resolve().parent.parent


class BuildConsistencyTests(unittest.TestCase):
    def test_version_matches_everywhere(self) -> None:
        package = json.loads((ROOT / "launcher" / "package.json").read_text(encoding="utf-8"))
        nsi = (ROOT / "build" / "installer.nsi").read_text(encoding="utf-8")
        manifest = json.loads((ROOT / "release-assets" / "manifest.json").read_text(encoding="utf-8"))
        update = json.loads((ROOT / "update-manifest.json").read_text(encoding="utf-8"))

        match = re.search(r'!define APP_VERSION "([^"]+)"', nsi)
        self.assertIsNotNone(match, "APP_VERSION is not defined in installer.nsi")
        nsi_version = match.group(1)

        self.assertEqual(package["version"], nsi_version)
        self.assertEqual(manifest["launcherVersion"], nsi_version)
        self.assertEqual(update["version"], nsi_version)

    def test_installer_asset_matches_version(self) -> None:
        update = json.loads((ROOT / "update-manifest.json").read_text(encoding="utf-8"))
        installer_name = update["installer"]["name"]
        self.assertEqual(
            ".".join(str(v) for v in version_tuple(installer_name)),
            update["version"],
        )

    def test_version_tuple(self) -> None:
        self.assertEqual(version_tuple("HBZ_Launcher_Setup_1.1.6.exe"), (1, 1, 6))
        self.assertEqual(version_tuple("HBZ_Launcher_Setup_1.2.exe"), (1, 2))
        self.assertEqual(version_tuple("unknown.exe"), (0,))

    def test_installer_script_exists(self) -> None:
        self.assertTrue((ROOT / "build" / "installer.nsi").is_file())
        self.assertTrue((ROOT / "tools" / "build_installer.py").is_file())


if __name__ == "__main__":
    unittest.main()
