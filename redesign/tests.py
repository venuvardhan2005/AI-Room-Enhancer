import base64
import io
import json
import tempfile
import time
from unittest.mock import MagicMock, patch
from pathlib import Path

from django.core.exceptions import SuspiciousFileOperation
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, TransactionTestCase, override_settings
from PIL import Image

from accounts.models import UserProfile
from redesign.ai_service import (
    CloudflareGenerationError,
    _call_cloudflare,
    build_room_redesign_prompt,
    generate_budget_breakdown,
    generate_furniture_recommendations,
)
from redesign.models import (
    AIPromptHistory,
    BudgetBreakdown,
    Feedback,
    FurnitureRecommendation,
    GeneratedDesign,
    RedesignResult,
    RoomUpload,
    SavedDesign,
)
from redesign.storage import SupabaseStorage


def _make_png_bytes(width: int = 128, height: int = 128, color=(100, 140, 180)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color=color).save(buf, format="PNG")
    return buf.getvalue()


class RoomEnhancerProductionTests(TestCase):
    def setUp(self) -> None:
        self._tmp_media = tempfile.TemporaryDirectory()
        self.override = override_settings(
            MEDIA_ROOT=self._tmp_media.name,
            ALLOWED_HOSTS=["127.0.0.1", "localhost", "testserver"],
            ASYNC_AI_GENERATION=False,
            CLOUDFLARE_MODEL="@cf/black-forest-labs/flux-2-klein-4b",
        )
        self.override.enable()

        self.user_a = UserProfile.objects.create_user(
            username="alice_test", email="alice@example.com", password="Password123!"
        )
        self.user_b = UserProfile.objects.create_user(
            username="bob_test", email="bob@example.com", password="Password123!"
        )

    def tearDown(self) -> None:
        self.override.disable()
        self._tmp_media.cleanup()

    def test_health_check_endpoint(self) -> None:
        c = Client(HTTP_HOST="127.0.0.1")
        resp = c.get("/api/health/")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "ok")
        self.assertEqual(resp.json()["database"], "connected")

    def test_auth_csrf_register_login_logout_and_session(self) -> None:
        c = Client(enforce_csrf_checks=True, HTTP_HOST="127.0.0.1")

        # Unauthenticated get_user returns 401 and sets csrftoken cookie
        r = c.get("/api/auth/user/")
        self.assertEqual(r.status_code, 401)
        self.assertIn("csrftoken", r.cookies)
        csrf_token = r.cookies["csrftoken"].value

        # Registration with valid CSRF succeeds (201)
        r_reg = c.post(
            "/api/auth/register/",
            data=json.dumps({
                "username": "charlie_test",
                "email": "charlie@example.com",
                "password": "Password123!",
                "password2": "Password123!",
            }),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(r_reg.status_code, 201)
        self.assertEqual(r_reg.json()["user"]["username"], "charlie_test")

        # Session persists on subsequent requests
        r_me = c.get("/api/auth/user/")
        self.assertEqual(r_me.status_code, 200)
        self.assertEqual(r_me.json()["username"], "charlie_test")

        # Authenticated POST without CSRF token is rejected (403)
        r_no_csrf = c.post("/api/auth/logout/")
        self.assertEqual(r_no_csrf.status_code, 403)

        # Logout with valid CSRF succeeds and invalidates session
        csrf_token = c.cookies["csrftoken"].value
        r_out = c.post("/api/auth/logout/", HTTP_X_CSRFTOKEN=csrf_token)
        self.assertEqual(r_out.status_code, 200)
        self.assertEqual(c.get("/api/dashboard/").status_code, 403)

        # Login succeeds
        r_pre = c.get("/api/auth/user/")
        csrf_token = r_pre.cookies["csrftoken"].value
        r_in = c.post(
            "/api/auth/login/",
            data=json.dumps({"username": "charlie_test", "password": "Password123!"}),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(r_in.status_code, 200)
        self.assertEqual(c.get("/api/dashboard/").status_code, 200)

    def test_upload_image_validation(self) -> None:
        c = Client(HTTP_HOST="127.0.0.1")
        c.force_login(self.user_a)

        # Corrupted / fake image rejected
        bad_file = SimpleUploadedFile("fake.png", b"not-an-image", content_type="image/png")
        r1 = c.post("/api/redesign/upload/", {"original_image": bad_file, "style": "modern"})
        self.assertEqual(r1.status_code, 400)

        # Too-small (< 64x64) image rejected
        tiny_file = SimpleUploadedFile("tiny.png", _make_png_bytes(32, 32), content_type="image/png")
        r2 = c.post("/api/redesign/upload/", {"original_image": tiny_file, "style": "modern"})
        self.assertEqual(r2.status_code, 400)

        # Invalid style rejected
        good_file = SimpleUploadedFile("room.png", _make_png_bytes(128, 128), content_type="image/png")
        r3 = c.post("/api/redesign/upload/", {"original_image": good_file, "style": "invalid_style"})
        self.assertEqual(r3.status_code, 400)

    @patch("redesign.ai_service._call_gemini_text", return_value=None)
    @patch("redesign.ai_service._call_cloudflare", return_value=_make_png_bytes(128, 128, (20, 80, 140)))
    def test_full_redesign_flow_sync_and_cross_user_isolation(self, mock_cloudflare, mock_gem) -> None:
        c_a = Client(HTTP_HOST="127.0.0.1")
        c_a.force_login(self.user_a)

        room_file = SimpleUploadedFile("living.png", _make_png_bytes(128, 128), content_type="image/png")
        r_up = c_a.post(
            "/api/redesign/upload/",
            {
                "original_image": room_file,
                "style": "modern",
                "budget_range": "20000-30000",
                "room_type": "living_room",
                "custom_ideas": "warm oak accents",
            },
        )
        self.assertEqual(r_up.status_code, 201, r_up.content)
        payload = r_up.json()
        result_pk = payload["id"]
        upload_pk = payload["upload_pk"]
        self.assertEqual(payload["variations_count"], 1)
        self.assertEqual(mock_cloudflare.call_count, 1)

        # Verify DB records created
        upload_obj = RoomUpload.objects.get(pk=upload_pk)
        self.assertEqual(upload_obj.status, RoomUpload.STATUS_COMPLETED)
        self.assertEqual(GeneratedDesign.objects.filter(room_upload=upload_obj).count(), 1)
        self.assertEqual(AIPromptHistory.objects.filter(room_upload=upload_obj).count(), 1)
        self.assertTrue(RedesignResult.objects.filter(pk=result_pk, room_upload=upload_obj).exists())
        self.assertTrue(BudgetBreakdown.objects.filter(room_upload=upload_obj).exists())
        self.assertTrue(FurnitureRecommendation.objects.filter(room_upload=upload_obj).exists())
        design = GeneratedDesign.objects.get(room_upload=upload_obj)
        self.assertEqual(design.variation_num, 1)
        self.assertEqual(design.ai_model_name, "Cloudflare Workers AI (@cf/black-forest-labs/flux-2-klein-4b)")
        self.assertTrue(Path(self._tmp_media.name, design.generated_image.name).is_file())
        self.assertIn("Living Room", design.prompt_text)
        self.assertIn("Modern", design.prompt_text)
        self.assertIn("₹20,000", design.prompt_text)
        self.assertIn("warm oak accents", design.prompt_text)

        # Verify owner endpoints work
        self.assertEqual(c_a.get("/api/dashboard/").status_code, 200)
        self.assertEqual(c_a.get(f"/api/redesign/result/{result_pk}/").status_code, 200)
        self.assertEqual(len(c_a.get(f"/api/redesign/upload/{upload_pk}/variations/").json()["variations"]), 1)
        self.assertEqual(c_a.get(f"/api/redesign/upload/{upload_pk}/budget-breakdown/").status_code, 200)
        self.assertEqual(c_a.get(f"/api/redesign/upload/{upload_pk}/furniture/").status_code, 200)

        # Save design & submit feedback
        var_id = GeneratedDesign.objects.filter(room_upload=upload_obj).first().id
        r_save = c_a.post(
            "/api/saved-designs/",
            data=json.dumps({"generated_design_id": var_id}),
            content_type="application/json",
        )
        self.assertEqual(r_save.status_code, 201)
        saved_pk = r_save.json()["id"]
        self.assertEqual(c_a.get("/api/saved-designs/").json()["count"], 1)

        r_fb = c_a.post(
            f"/api/redesign/result/{result_pk}/feedback/",
            data=json.dumps({"comment": "Looks great!", "rating": 5}),
            content_type="application/json",
        )
        self.assertEqual(r_fb.status_code, 201)
        self.assertEqual(Feedback.objects.filter(redesign_id=result_pk).count(), 1)

        # Protected media access works for owner
        r_media_a = c_a.get(f"/api/media/{upload_obj.original_image.name}")
        self.assertEqual(r_media_a.status_code, 200)
        self.assertTrue(b"".join(r_media_a.streaming_content))

        # Cross-user isolation: User B must be blocked from User A's data and images
        GeneratedDesign.objects.create(
            room_upload=upload_obj,
            generated_image=design.generated_image.name,
            variation_num=2,
            design_description="Historical second design",
        )
        GeneratedDesign.objects.create(
            room_upload=upload_obj,
            generated_image=design.generated_image.name,
            variation_num=3,
            design_description="Historical third design",
        )
        self.assertEqual(
            len(c_a.get(f"/api/redesign/upload/{upload_pk}/variations/").json()["variations"]),
            3,
        )
        c_b = Client(HTTP_HOST="127.0.0.1")
        c_b.force_login(self.user_b)
        self.assertEqual(c_b.get(f"/api/redesign/result/{result_pk}/").status_code, 404)
        self.assertEqual(c_b.get(f"/api/redesign/upload/{upload_pk}/variations/").status_code, 404)
        self.assertEqual(c_b.get(f"/api/redesign/upload/{upload_pk}/budget-breakdown/").status_code, 404)
        self.assertEqual(c_b.get(f"/api/redesign/upload/{upload_pk}/furniture/").status_code, 404)
        self.assertEqual(c_b.get(f"/api/redesign/upload/{upload_pk}/status/").status_code, 404)
        self.assertEqual(c_b.delete(f"/api/saved-designs/{saved_pk}/").status_code, 404)
        self.assertEqual(c_b.get(f"/api/media/{upload_obj.original_image.name}").status_code, 403)

        # Anonymous user cannot access protected media
        c_anon = Client(HTTP_HOST="127.0.0.1")
        self.assertEqual(c_anon.get(f"/api/media/{upload_obj.original_image.name}").status_code, 403)

        # Owner can delete saved design
        self.assertEqual(c_a.delete(f"/api/saved-designs/{saved_pk}/").status_code, 200)
        self.assertEqual(SavedDesign.objects.filter(pk=saved_pk).count(), 0)

    def test_cloudflare_request_matches_tested_image_to_image_format(self) -> None:
        image_bytes = _make_png_bytes(128, 128)
        cloudflare_image = _make_png_bytes(128, 128, (80, 120, 160))
        response = MagicMock(
            status_code=200,
            headers={"Content-Type": "application/json"},
            json=lambda: {
                "success": True,
                "result": {"image": base64.b64encode(cloudflare_image).decode("ascii")},
            },
        )
        with override_settings(
            CLOUDFLARE_ACCOUNT_ID="a" * 32,
            CLOUDFLARE_API_TOKEN="cloudflare-test-token",
            CLOUDFLARE_MODEL="@cf/black-forest-labs/flux-2-klein-4b",
        ):
            with patch("redesign.ai_service.requests.post", return_value=response) as mock_post:
                generated = _call_cloudflare(image_bytes, "A test room redesign prompt.")

        self.assertEqual(mock_post.call_count, 1)
        args, kwargs = mock_post.call_args
        self.assertEqual(
            args[0],
            "https://api.cloudflare.com/client/v4/accounts/"
            + "a" * 32
            + "/ai/run/@cf/black-forest-labs/flux-2-klein-4b",
        )
        self.assertEqual(kwargs["headers"], {"Authorization": "Bearer cloudflare-test-token"})
        self.assertEqual(set(kwargs["files"]), {"input_image_0"})
        filename, upload_file, content_type = kwargs["files"]["input_image_0"]
        self.assertEqual((filename, content_type), ("room.jpg", "image/jpeg"))
        with Image.open(io.BytesIO(upload_file.getvalue())) as prepared:
            self.assertEqual(prepared.format, "JPEG")
            self.assertEqual(prepared.mode, "RGB")
            self.assertEqual(prepared.size, (128, 128))
        self.assertEqual(
            kwargs["data"],
            {"prompt": "A test room redesign prompt.", "width": "768", "height": "768"},
        )
        self.assertEqual(kwargs["timeout"], (10, 150))
        self.assertFalse(kwargs["allow_redirects"])
        with Image.open(io.BytesIO(generated)) as output:
            self.assertEqual(output.format, "PNG")

    def test_cloudflare_errors_never_retry_or_expose_token(self) -> None:
        import requests

        with override_settings(
            CLOUDFLARE_ACCOUNT_ID="b" * 32,
            CLOUDFLARE_API_TOKEN="cloudflare-secret-test-token",
            CLOUDFLARE_MODEL="@cf/black-forest-labs/flux-2-klein-4b",
        ):
            unauthorized = MagicMock(
                status_code=401,
                headers={"Content-Type": "application/json"},
                json=lambda: {"success": False},
            )
            with patch("redesign.ai_service.requests.post", return_value=unauthorized) as mock_post:
                with self.assertRaises(CloudflareGenerationError) as ctx:
                    _call_cloudflare(_make_png_bytes(), "test prompt")
                self.assertEqual(mock_post.call_count, 1)
                self.assertNotIn("cloudflare-secret-test-token", str(ctx.exception))

            with patch(
                "redesign.ai_service.requests.post",
                side_effect=requests.exceptions.ReadTimeout(),
            ) as mock_post:
                with self.assertRaisesRegex(CloudflareGenerationError, "not retried"):
                    _call_cloudflare(_make_png_bytes(), "test prompt")
                self.assertEqual(mock_post.call_count, 1)

    def test_cloudflare_handles_direct_image_quota_and_invalid_responses(self) -> None:
        image_bytes = _make_png_bytes()
        with override_settings(
            CLOUDFLARE_ACCOUNT_ID="c" * 32,
            CLOUDFLARE_API_TOKEN="cloudflare-test-token",
            CLOUDFLARE_MODEL="@cf/black-forest-labs/flux-2-klein-4b",
        ):
            direct_image = MagicMock(
                status_code=200,
                headers={"Content-Type": "image/png"},
                content=image_bytes,
            )
            with patch("redesign.ai_service.requests.post", return_value=direct_image) as mock_post:
                generated = _call_cloudflare(_make_png_bytes(), "test prompt")
                self.assertEqual(mock_post.call_count, 1)
            with Image.open(io.BytesIO(generated)) as output:
                self.assertEqual(output.format, "PNG")

            quota_response = MagicMock(
                status_code=429,
                headers={"Content-Type": "application/json"},
                json=lambda: {"success": False},
            )
            with patch("redesign.ai_service.requests.post", return_value=quota_response) as mock_post:
                with self.assertRaisesRegex(CloudflareGenerationError, "quota"):
                    _call_cloudflare(image_bytes, "test prompt")
                self.assertEqual(mock_post.call_count, 1)

            invalid_image_response = MagicMock(
                status_code=200,
                headers={"Content-Type": "application/json"},
                json=lambda: {
                    "success": True,
                    "result": {"image": base64.b64encode(b"not an image").decode("ascii")},
                },
            )
            with patch("redesign.ai_service.requests.post", return_value=invalid_image_response):
                with self.assertRaisesRegex(CloudflareGenerationError, "invalid image data"):
                    _call_cloudflare(image_bytes, "test prompt")

            with patch("redesign.ai_service.requests.post") as mock_post:
                with self.assertRaisesRegex(ValueError, "supported image"):
                    _call_cloudflare(b"not an image", "test prompt")
                mock_post.assert_not_called()

    def test_prompt_covers_room_types_and_differentiates_styles_and_budgets(self) -> None:
        room_types = (
            "living_room", "bedroom", "kitchen", "bathroom",
            "office", "dining_room", "other",
        )
        prompts = [
            build_room_redesign_prompt("modern", "20000-30000", "warm oak", room_type)
            for room_type in room_types
        ]
        for label, prompt in zip(
            ("Living Room", "Bedroom", "Kitchen", "Bathroom", "Home Office", "Dining Room", "Other"),
            prompts,
        ):
            self.assertIn(label, prompt)
            self.assertIn("warm oak", prompt)
            self.assertIn("windows, doors", prompt)

        modern = build_room_redesign_prompt("modern", "20000-30000", "", "living_room")
        minimalist = build_room_redesign_prompt("minimalist", "20000-30000", "", "living_room")
        luxury_budget = build_room_redesign_prompt("modern", "100000-200000", "", "living_room")
        self.assertNotEqual(modern, minimalist)
        self.assertNotEqual(modern, luxury_budget)

    def test_gemini_valid_json_and_fallback(self) -> None:
        valid_budget = json.dumps([
            {"category": "Furniture", "recommendation": "Sofa", "min_cost": 8000, "max_cost": 12000, "explanation": "Main seating"}
        ])
        with patch("redesign.ai_service._call_gemini_text", return_value=valid_budget):
            res = generate_budget_breakdown("modern", "20000-30000", "living_room")
            self.assertIn("Gemini", res["source"])
            self.assertEqual(res["total_min"], 8000)

        with patch("redesign.ai_service._call_gemini_text", return_value=None):
            res_fb = generate_budget_breakdown("modern", "20000-30000", "living_room")
            self.assertIn("Fallback", res_fb["source"])
            self.assertEqual(len(res_fb["items"]), 7)

            furn_fb = generate_furniture_recommendations("modern", "20000-30000", "bedroom")
            self.assertIn("Fallback", furn_fb["source"])
            self.assertGreaterEqual(len(furn_fb["items"]), 5)

    def test_supabase_storage_backend_unit(self) -> None:
        storage = SupabaseStorage(
            supabase_url="https://example.supabase.co",
            secret_key="sb_secret_test_only",
            bucket_name="room-images",
            signed_url_expiry=1800,
        )

        # Path traversal rejected
        with self.assertRaises(SuspiciousFileOperation):
            storage._normalize_name("../secret.txt")

        # Save sends x-upsert=false and auth headers
        mock_post_resp = MagicMock(status_code=200, text="{}")
        mock_sign_resp = MagicMock(
            status_code=200,
            json=lambda: {"signedURL": "/object/sign/room-images/rooms/originals/room.png?token=abc"},
        )
        with patch.object(storage._session, "post", side_effect=[mock_post_resp, mock_sign_resp]) as mock_post:
            saved = storage._save("rooms/originals/room.png", ContentFile(b"abc"))
            self.assertEqual(saved, "rooms/originals/room.png")
            _, kwargs = mock_post.call_args_list[0]
            self.assertEqual(kwargs["headers"]["x-upsert"], "false")
            self.assertEqual(kwargs["headers"]["apikey"], "sb_secret_test_only")

            signed = storage.url("rooms/originals/room.png")
            self.assertEqual(
                signed,
                "https://example.supabase.co/storage/v1/object/sign/room-images/rooms/originals/room.png?token=abc",
            )
            self.assertNotIn("sb_secret_test_only", signed)


class AsyncUploadTransactionTests(TransactionTestCase):
    def setUp(self) -> None:
        self._tmp_media = tempfile.TemporaryDirectory()
        self.override = override_settings(
            MEDIA_ROOT=self._tmp_media.name,
            ALLOWED_HOSTS=["127.0.0.1", "localhost", "testserver"],
            ASYNC_AI_GENERATION=True,
        )
        self.override.enable()
        self.user = UserProfile.objects.create_user(
            username="async_user", email="async@example.com", password="Password123!"
        )

    def tearDown(self) -> None:
        self.override.disable()
        self._tmp_media.cleanup()

    @patch("redesign.ai_service._call_gemini_text", return_value=None)
    @patch("redesign.ai_service._call_cloudflare", side_effect=lambda *a, **kw: _make_png_bytes(128, 128, (30, 90, 150)))
    def test_async_upload_and_status_polling(self, mock_cloudflare, mock_gem) -> None:
        c = Client(HTTP_HOST="127.0.0.1")
        c.force_login(self.user)
        room_file = SimpleUploadedFile("bedroom.png", _make_png_bytes(128, 128), content_type="image/png")

        r_up = c.post(
            "/api/redesign/upload/",
            {
                "original_image": room_file,
                "style": "minimalist",
                "budget_range": "10000-20000",
                "room_type": "bedroom",
            },
        )
        self.assertEqual(r_up.status_code, 202)
        upload_pk = r_up.json()["upload_pk"]

        status_data = None
        for _ in range(60):
            r_st = c.get(f"/api/redesign/upload/{upload_pk}/status/")
            self.assertEqual(r_st.status_code, 200)
            status_data = r_st.json()
            if status_data["status"] == "completed":
                break
            time.sleep(0.15)
        self.assertIsNotNone(status_data)
        self.assertEqual(status_data["status"], "completed")
        self.assertEqual(status_data["variations_count"], 1)
        self.assertEqual(mock_cloudflare.call_count, 1)
        self.assertEqual(GeneratedDesign.objects.filter(room_upload_id=upload_pk).count(), 1)
        # Wait briefly so background thread finishes connections.close_all() before DB teardown
        time.sleep(0.5)
