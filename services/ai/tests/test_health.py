from datetime import datetime

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_reports_ok():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "resqyn-ai"
    # The time must be a valid ISO timestamp, like the other services return.
    datetime.fromisoformat(body["time"].replace("Z", "+00:00"))
