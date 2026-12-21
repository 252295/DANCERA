import os
import tempfile
import unittest
from urllib.parse import parse_qs, urlparse

_temp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(_temp.name, "test.db").replace("\\", "/")
os.environ["DANCERA_ENV"] = "development"
os.environ["DANCERA_UPLOAD_DIR"] = os.path.join(_temp.name, "uploads")
from fastapi.testclient import TestClient
from backend.main import app, engine


def tearDownModule():
    engine.dispose()
    _temp.cleanup()


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_guest_learning_and_challenges(self):
        state = self.client.post("/api/demo").json()
        self.assertTrue(state["user"]["guest"])
        self.assertEqual(self.client.get("/api/catalog").status_code, 200)
        saved = self.client.post("/api/saved", json={"lessonId": "lesson-1", "kind": "favourite", "saved": True})
        self.assertIn("lesson-1", saved.json()["favourites"])
        progress = self.client.post("/api/progress", json={"lessonId": "lesson-1", "complete": True})
        self.assertTrue(progress.json()["learning"][0]["completed"])
        self.assertEqual(self.client.post("/api/activity", json={"seconds": 20}).status_code, 200)
        self.assertEqual(self.client.post("/api/challenges/complete", json={"id": "daily-bounce"}).status_code, 200)
        self.assertEqual(self.client.post("/api/challenges/complete", json={"id": "daily-groove"}).status_code, 403)
        self.assertEqual(self.client.post("/api/progress", json={"lessonId": "lesson-4"}).status_code, 403)
        collection = self.client.post("/api/collections", json={"name": "Practice", "lessons": ["lesson-1"]})
        self.assertEqual(collection.json()["collections"][0]["name"], "Practice")
        self.assertEqual(self.client.delete("/api/account").status_code, 200)
        self.assertIsNone(self.client.get("/api/session").json())

    def test_registration_preferences_and_reset(self):
        data = {"name": "Test Dancer", "username": "test_dancer", "email": "test@example.com",
                "phone": "123456789", "country": "Turkey", "password": "test-pass-123", "confirm": "test-pass-123"}
        response = self.client.post("/api/register", json=data)
        self.assertEqual(response.status_code, 200, response.text)
        token = parse_qs(urlparse(response.json()["devLink"]).query)["token"][0]
        self.assertEqual(self.client.post("/api/token/verify", json={"token": token}).status_code, 200)
        prefs = {"experience": "Complete beginner", "styles": ["Hip-hop"], "goals": ["Learn choreography"],
                 "availability": "10–15 minutes daily", "format": "Step-by-step lessons", "onboarded": True}
        self.assertEqual(self.client.put("/api/preferences", json=prefs).status_code, 200)
        self.assertEqual(self.client.post("/api/logout").status_code, 200)
        self.assertEqual(self.client.post("/api/login", json={"email": data["email"], "password": data["password"]}).status_code, 200)
        reset = self.client.post("/api/forgot", json={"email": data["email"]}).json()
        token = parse_qs(urlparse(reset["devLink"]).query)["token"][0]
        self.assertEqual(self.client.post("/api/token/reset", json={"token": token, "password": "new-test-pass"}).status_code, 200)
        self.assertEqual(self.client.post("/api/login", json={"email": data["email"], "password": "new-test-pass"}).status_code, 200)
        self.assertEqual(self.client.delete("/api/account").status_code, 200)

    def test_origin_protection(self):
        response = self.client.post("/api/demo", headers={"Origin": "https://untrusted.example"})
        self.assertEqual(response.status_code, 403)

    def test_private_video_upload(self):
        self.client.post("/api/demo")
        self.assertEqual(self.client.post("/api/practice-videos?title=Bad", content=b"not a video").status_code, 415)
        sample = b"\x00\x00\x00\x18ftypisom" + b"sample video bytes"
        result = self.client.post("/api/practice-videos?title=Practice", content=sample, headers={"Content-Type": "video/mp4"})
        self.assertEqual(result.status_code, 201, result.text)
        video = result.json()
        self.assertEqual(self.client.get("/api/practice-videos").json()[0]["title"], "Practice")
        self.assertEqual(self.client.get(video["url"]).content, sample)
        other = TestClient(app)
        other.post("/api/demo")
        self.assertEqual(other.get(video["url"]).status_code, 404)
        self.assertEqual(other.delete("/api/practice-videos/" + video["id"]).status_code, 404)
        self.assertEqual(self.client.delete("/api/practice-videos/" + video["id"]).status_code, 200)
        self.assertEqual(self.client.get(video["url"]).status_code, 404)
        self.client.delete("/api/account")
        other.delete("/api/account")

    def test_quicktime_video_upload(self):
        self.client.post("/api/demo")
        sample = b"\x00\x00\x00\x14ftypqt  " + b"sample quicktime"
        response = self.client.post("/api/practice-videos?title=iPhone", content=sample,
                                    headers={"Content-Type": "video/quicktime"})
        self.assertEqual(response.status_code, 201, response.text)
        video = response.json()
        self.assertEqual(video["contentType"], "video/quicktime")
        streamed = self.client.get(video["url"])
        self.assertEqual(streamed.content, sample)
        self.assertIn("video/quicktime", streamed.headers["content-type"])
        self.client.delete("/api/account")

    def test_mobile_bearer_session(self):
        response = self.client.post("/api/demo", headers={"X-Dancera-Client": "mobile"})
        self.assertEqual(response.status_code, 200)
        token = response.json()["token"]
        self.assertNotIn("set-cookie", response.headers)
        headers = {"Authorization": "Bearer " + token}
        self.assertTrue(self.client.get("/api/session", headers=headers).json()["user"]["guest"])
        self.assertEqual(self.client.post("/api/logout", headers=headers).status_code, 200)
        self.assertIsNone(self.client.get("/api/session", headers=headers).json())

    def test_mobile_registration_and_login(self):
        self.assertEqual(self.client.get("/api/health").json()["service"], "dancera")
        mobile = {"X-Dancera-Client": "mobile"}
        data = {"name": "Mobile Dancer", "username": "mobile_dancer", "email": "mobile@example.com",
                "phone": "123456789", "country": "Turkey", "password": "test-pass-123", "confirm": "test-pass-123"}
        registered = self.client.post("/api/register", json=data, headers=mobile)
        self.assertEqual(registered.status_code, 200, registered.text)
        self.assertTrue(registered.json()["token"])
        self.assertNotIn("set-cookie", registered.headers)
        self.assertEqual(self.client.post("/api/login", json={"email": data["email"], "password": "wrong"}, headers=mobile).status_code, 401)
        logged_in = self.client.post("/api/login", json={"email": data["email"].upper(), "password": data["password"]}, headers=mobile)
        self.assertEqual(logged_in.status_code, 200, logged_in.text)
        headers = {"Authorization": "Bearer " + logged_in.json()["token"]}
        self.assertEqual(self.client.get("/api/session", headers=headers).json()["user"]["email"], data["email"])
        self.assertEqual(self.client.delete("/api/account", headers=headers).status_code, 200)


if __name__ == "__main__":
    unittest.main()
