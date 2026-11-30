import json
import tempfile
import unittest
from pathlib import Path

from tools.validate_manifest import local_errors

GOOD_SHA = "a" * 64


class ValidateManifestTests(unittest.TestCase):
    def make_files(self, size: object = 1234, sha: object = GOOD_SHA) -> tuple[str, str]:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        manifest = root / "manifest.json"
        checksums = root / "SHA256SUMS"
        manifest.write_text(
            json.dumps(
                {
                    "baseUrl": "https://example.invalid",
                    "launcherVersion": "1.1.5",
                    "files": {"java/test.zip": {"sha256": sha, "size": size}},
                }
            ),
            encoding="utf-8",
        )
        checksums.write_text(f"{GOOD_SHA}  java__test.zip\n", encoding="utf-8")
        return str(manifest), str(checksums)

    def test_valid_manifest(self) -> None:
        manifest, checksums = self.make_files()
        self.assertEqual(local_errors(manifest, checksums), [])

    def test_missing_size_is_reported(self) -> None:
        manifest, checksums = self.make_files(size=None)
        errors = local_errors(manifest, checksums)
        self.assertTrue(any("invalid or missing size" in e for e in errors))

    def test_bad_sha_is_reported(self) -> None:
        manifest, checksums = self.make_files(sha="xyz")
        errors = local_errors(manifest, checksums)
        self.assertTrue(any("invalid or missing sha256" in e for e in errors))


if __name__ == "__main__":
    unittest.main()
