"""CareerPilot AI backend tests - covers auth, jobs, applications, dashboard, profile, AI endpoints."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or "https://careerpilot-ai-4.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = "candidate@careerpilot.ai"
DEMO_PASSWORD = "CareerPilot2026!"


@pytest.fixture(scope="session")
def auth_token():
    r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
    assert r.status_code == 200, f"Login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "access_token" in data and isinstance(data["access_token"], str)
    return data["access_token"]


@pytest.fixture(scope="session")
def headers(auth_token):
    return {"Authorization": f"Bearer {auth_token}", "Content-Type": "application/json"}


# ---------- Auth ----------
class TestAuth:
    def test_login_success(self):
        r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert data["user"]["email"] == DEMO_EMAIL
        assert "access_token" in data

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrong"}, timeout=30)
        assert r.status_code == 401

    def test_signup_then_me(self):
        import uuid as _uuid
        email = f"test_{_uuid.uuid4().hex[:8]}@careerpilot.ai"
        r = requests.post(f"{API}/auth/signup", json={"email": email, "password": "Pw12345!", "full_name": "TEST User"}, timeout=30)
        assert r.status_code == 200, r.text
        token = r.json()["access_token"]
        m = requests.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"}, timeout=30)
        assert m.status_code == 200
        assert m.json()["email"] == email
        assert "profile" in m.json()

    def test_signup_duplicate(self):
        r = requests.post(f"{API}/auth/signup", json={"email": DEMO_EMAIL, "password": "x"}, timeout=30)
        assert r.status_code == 400

    def test_me_requires_auth(self):
        r = requests.get(f"{API}/auth/me", timeout=30)
        assert r.status_code in (401, 403)


# ---------- Jobs ----------
class TestJobs:
    def test_list_jobs(self):
        r = requests.get(f"{API}/jobs", timeout=30)
        assert r.status_code == 200
        jobs = r.json()
        assert isinstance(jobs, list)
        assert len(jobs) == 12, f"expected 12 seeded jobs got {len(jobs)}"
        for j in jobs:
            assert "id" in j and "title" in j and "company" in j

    def test_filter_jobs(self):
        r = requests.get(f"{API}/jobs", params={"q": "React", "location": "Bengaluru"}, timeout=30)
        assert r.status_code == 200
        jobs = r.json()
        assert isinstance(jobs, list)
        for j in jobs:
            assert "bengaluru" in j["location"].lower()

    def test_get_job_by_id(self):
        jobs = requests.get(f"{API}/jobs", timeout=30).json()
        jid = jobs[0]["id"]
        r = requests.get(f"{API}/jobs/{jid}", timeout=30)
        assert r.status_code == 200
        assert r.json()["id"] == jid

    def test_get_job_404(self):
        r = requests.get(f"{API}/jobs/nonexistent-id", timeout=30)
        assert r.status_code == 404


# ---------- Profile ----------
class TestProfile:
    def test_get_profile(self, headers):
        r = requests.get(f"{API}/profile", headers=headers, timeout=30)
        assert r.status_code == 200
        assert "full_name" in r.json()

    def test_update_profile(self, headers):
        r = requests.put(f"{API}/profile", headers=headers, json={"location": "TEST_Bengaluru"}, timeout=30)
        assert r.status_code == 200
        assert r.json()["location"] == "TEST_Bengaluru"
        # verify persistence
        g = requests.get(f"{API}/profile", headers=headers, timeout=30)
        assert g.json()["location"] == "TEST_Bengaluru"


# ---------- Applications ----------
class TestApplications:
    def test_app_crud(self, headers):
        jobs = requests.get(f"{API}/jobs", timeout=30).json()
        jid = jobs[0]["id"]
        # Create
        c = requests.post(f"{API}/applications", headers=headers, json={"job_id": jid, "status": "Saved", "notes": "TEST"}, timeout=30)
        assert c.status_code == 200, c.text
        app_id = c.json()["id"]
        # List with joined job info
        lst = requests.get(f"{API}/applications", headers=headers, timeout=30)
        assert lst.status_code == 200
        found = [a for a in lst.json() if a["id"] == app_id]
        assert found and found[0]["job"] is not None and found[0]["job"]["id"] == jid
        # Upsert (same job_id should update not create new)
        c2 = requests.post(f"{API}/applications", headers=headers, json={"job_id": jid, "status": "Applied"}, timeout=30)
        assert c2.status_code == 200
        # Update
        u = requests.put(f"{API}/applications/{app_id}", headers=headers, json={"status": "Interview"}, timeout=30)
        assert u.status_code == 200
        assert u.json()["status"] == "Interview"
        # Delete
        d = requests.delete(f"{API}/applications/{app_id}", headers=headers, timeout=30)
        assert d.status_code == 200


# ---------- Dashboard ----------
class TestDashboard:
    def test_dashboard_stats(self, headers):
        r = requests.get(f"{API}/dashboard/stats", headers=headers, timeout=30)
        assert r.status_code == 200
        data = r.json()
        assert "by_status" in data and "interview_rate" in data and "offer_rate" in data
        for k in ["Saved", "Applied", "Interview", "Rejected", "Offer"]:
            assert k in data["by_status"]


# ---------- AI ----------
SAMPLE_RESUME = """Senior .NET Full Stack Developer with 4 years experience in C#, ASP.NET Core, Web API, Entity Framework, SQL Server, and React.
Built microservices on Azure. Strong with REST APIs, CI/CD, Docker, and unit testing with xUnit."""


class TestAI:
    def test_resume_analyze(self, headers):
        r = requests.post(f"{API}/ai/resume/analyze", headers=headers,
                          json={"resume_text": SAMPLE_RESUME, "target_role": ".NET Full Stack Developer"}, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "ats_score" in data
        assert isinstance(data.get("ats_score"), (int, float))

    def test_resume_tailor(self, headers):
        jobs = requests.get(f"{API}/jobs", timeout=30).json()
        r = requests.post(f"{API}/ai/resume/tailor", headers=headers,
                          json={"resume_text": SAMPLE_RESUME, "job_id": jobs[0]["id"]}, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert any(k in data for k in ("summary", "bullets", "keywords"))

    def test_cover_letter(self, headers):
        jobs = requests.get(f"{API}/jobs", timeout=30).json()
        r = requests.post(f"{API}/ai/cover-letter", headers=headers, json={"job_id": jobs[0]["id"]}, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert any(k in data for k in ("cover_letter", "recruiter_message", "linkedin_message", "referral_request"))

    def test_interview_questions(self, headers):
        r = requests.post(f"{API}/ai/interview/questions", headers=headers, json={"category": "C# / .NET Core", "count": 8}, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        # accept either a list or dict containing list
        items = data if isinstance(data, list) else data.get("questions", [])
        assert isinstance(items, list) and len(items) >= 1
        assert "question" in items[0]

    def test_interview_mock(self, headers):
        r = requests.post(f"{API}/ai/interview/mock", headers=headers,
                          json={"category": "C# / .NET Core", "history": [], "message": "Tell me about async/await in C#."},
                          timeout=60)
        assert r.status_code == 200, r.text
        assert "reply" in r.json() and len(r.json()["reply"]) > 0
