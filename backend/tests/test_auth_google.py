"""Google OAuth 驗證端點單元測試（含 MongoDB google_client_id 回退）。"""

from __future__ import annotations

import asyncio
import unittest
from unittest.mock import AsyncMock, patch

import jwt
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import auth as auth_api
from app.config.settings import get_settings


class TestAuthGoogleClientIdFallback(unittest.TestCase):
    def setUp(self):
        self.settings = get_settings()
        self._orig_google_client_id = self.settings.google_client_id
        self.settings.google_client_id = ""

        app = FastAPI()
        app.include_router(auth_api.router)

        async def _noop_rate_limit():
            return None

        app.dependency_overrides[auth_api._check_google_verify_rate_limit] = _noop_rate_limit
        self.client = TestClient(app)

    def tearDown(self):
        self.settings.google_client_id = self._orig_google_client_id

    def test_verify_google_token_falls_back_to_mongo_client_id_and_issues_admin_jwt(self):
        mongo_client_id = "123456789012-abcdefghijklmnopqrstuvwxyz123456.apps.googleusercontent.com"

        async def fake_get_setting(key, default=None):
            if key == "google_client_id":
                return f"  {mongo_client_id}  "
            if key == "allowed_admin_emails":
                return ["frank210@gmail.com"]
            return default

        with (
            patch.object(auth_api, "get_setting", side_effect=fake_get_setting),
            patch(
                "google.oauth2.id_token.verify_oauth2_token",
                return_value={
                    "email": "frank210@gmail.com",
                    "name": "Frank",
                    "picture": "https://example.com/avatar.png",
                },
            ) as mock_verify,
        ):
            res = self.client.post("/api/v1/auth/google/verify", json={"id_token": "fake-id-token"})

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body["valid"])
        self.assertTrue(body["is_admin"])
        self.assertEqual(body["email"], "frank210@gmail.com")
        self.assertEqual(body["name"], "Frank")
        self.assertTrue(body["token"])

        # 確認 verify_oauth2_token 收到 MongoDB 讀取並去空白的 client_id
        self.assertEqual(mock_verify.call_count, 1)
        self.assertEqual(mock_verify.call_args.args[0], "fake-id-token")
        self.assertEqual(mock_verify.call_args.args[2], mongo_client_id)

        decoded = jwt.decode(body["token"], self.settings.admin_secret, algorithms=["HS256"])
        self.assertTrue(decoded["is_admin"])
        self.assertEqual(decoded["email"], "frank210@gmail.com")

    def test_verify_google_token_returns_invalid_when_both_env_and_mongo_empty(self):
        fake_get_setting = AsyncMock(return_value="")

        with (
            patch.object(auth_api, "get_setting", fake_get_setting),
            patch("google.oauth2.id_token.verify_oauth2_token") as mock_verify,
        ):
            res = self.client.post("/api/v1/auth/google/verify", json={"id_token": "any-token"})

        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertFalse(body["valid"])
        self.assertFalse(body["is_admin"])
        self.assertEqual(body["token"], "")
        mock_verify.assert_not_called()

    def test_get_google_client_id_env_takes_precedence_and_db_error_is_safe(self):
        self.settings.google_client_id = "  env-client-id.apps.googleusercontent.com  "
        fake_get_setting = AsyncMock(return_value="mongo-should-not-win")
        with patch.object(auth_api, "get_setting", fake_get_setting):
            resolved = asyncio.run(auth_api._get_google_client_id())
        self.assertEqual(resolved, "env-client-id.apps.googleusercontent.com")
        fake_get_setting.assert_not_called()

        self.settings.google_client_id = ""
        with patch.object(auth_api, "get_setting", side_effect=RuntimeError("db down")):
            resolved_err = asyncio.run(auth_api._get_google_client_id())
        self.assertEqual(resolved_err, "")

    def test_verify_google_token_logs_exception_type_on_verify_failure(self):
        fake_get_setting = AsyncMock(return_value="client-id.apps.googleusercontent.com")
        with (
            patch.object(auth_api, "get_setting", fake_get_setting),
            patch("google.oauth2.id_token.verify_oauth2_token", side_effect=ValueError("bad audience")),
            self.assertLogs(auth_api.logger, level="WARNING") as cm,
        ):
            res = self.client.post("/api/v1/auth/google/verify", json={"id_token": "secret-token-value"})

        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["valid"])
        log_output = "\n".join(cm.output)
        self.assertIn("google token verify failed: ValueError", log_output)
        self.assertNotIn("secret-token-value", log_output)


if __name__ == "__main__":
    unittest.main()
