import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django
from django.conf import settings
from django.test import override_settings
from PIL import Image

django.setup()

from redesign.ai_service import generate_room_design


def _make_png_bytes() -> bytes:
    image = io.BytesIO()
    Image.new("RGB", (128, 128), (100, 140, 180)).save(image, format="PNG")
    return image.getvalue()


class RoomRedesignServiceTests(unittest.TestCase):
    def test_generation_is_mocked_and_stores_one_design(self) -> None:
        storage_config = {
            alias: dict(config)
            for alias, config in settings.STORAGES.items()
        }
        storage_config["default"] = {
            "BACKEND": "django.core.files.storage.FileSystemStorage"
        }

        with tempfile.TemporaryDirectory() as media_root:
            with override_settings(
                MEDIA_ROOT=media_root,
                STORAGES=storage_config,
                CLOUDFLARE_MODEL="@cf/black-forest-labs/flux-2-klein-4b",
            ):
                with patch(
                    "redesign.ai_service._call_cloudflare",
                    return_value=_make_png_bytes(),
                ) as mock_cloudflare:
                    path, description, metadata = generate_room_design(
                        _make_png_bytes(),
                        "modern",
                        "20000-30000",
                        "warm lighting",
                        "bedroom",
                    )

                    self.assertEqual(mock_cloudflare.call_count, 1)
                    self.assertEqual(description, "AI-Powered Redesign")
                    self.assertEqual(metadata["variation_num"], 1)
                    self.assertTrue(Path(media_root, path).is_file())


if __name__ == "__main__":
    unittest.main()
