import os
import tempfile
import unittest
from urllib.parse import parse_qs, urlparse

_temp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + os.path.join(_temp.name, "test.db").replace("\\", "/")
os.environ["DANCERA_ENV"] = "development"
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


if __name__ == "__main__":
    unittest.main()
