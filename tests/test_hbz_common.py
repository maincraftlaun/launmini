import unittest

from tools.hbz_common import (
    asset_to_logical,
    logical_to_asset,
    version_from_tag,
)


class MappingTests(unittest.TestCase):
    CASES = {
        "launcher__HBZ_Launcher.exe": "launcher/HBZ_Launcher.exe",
        "java__temurin17-jre.zip": "java/temurin17-jre.zip",
        "loader__forge-1.20.1-47.4.0-installer.jar": "loader/forge-1.20.1-47.4.0-installer.jar",
        "minecraft__version_manifest_v2.json": "minecraft/version_manifest_v2.json",
        "modpacks__DeceasedCraft_Beta-5.10.161.zip": "modpacks/DeceasedCraft_Beta-5.10.161.zip",
        "minecraft-bundle.zip": "minecraft-bundle.zip",
        "SHA256SUMS": "SHA256SUMS",
    }

    def test_asset_to_logical(self) -> None:
        for asset, logical in self.CASES.items():
            with self.subTest(asset=asset):
                self.assertEqual(asset_to_logical(asset), logical)

    def test_roundtrip(self) -> None:
        for logical in self.CASES.values():
            with self.subTest(logical=logical):
                self.assertEqual(asset_to_logical(logical_to_asset(logical)), logical)

    def test_version_from_tag(self) -> None:
        self.assertEqual(version_from_tag("hbz-1.1.5"), "1.1.5")
        self.assertEqual(version_from_tag("1.2.0"), "1.2.0")


if __name__ == "__main__":
    unittest.main()
