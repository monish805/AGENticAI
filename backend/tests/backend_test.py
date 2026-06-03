"""CareerPilot AI backend tests - covers auth, jobs, applications, dashboard, profile, AI endpoints."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or "https://careerpilot-ai-4.preview.emergentagent.com"
BASE_URL = BASE_URL.rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = os.environ.get("DEMO_EMAIL", "candidate@careerpilot.ai")
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD", "CareerPilot2026!")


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
        assert len(jobs) >= 12, f"expected at least 12 seeded jobs got {len(jobs)}"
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


# ---------- Mohd Amir profile content check ----------
class TestProfileContent:
    def test_profile_is_mohd_amir(self, headers):
        r = requests.get(f"{API}/profile", headers=headers, timeout=30)
        assert r.status_code == 200
        p = r.json()
        assert p["full_name"] == "Mohd Amir"
        assert p["email"] == "emailtomohdamir@gmail.com"
        assert ".NET Developer" in p["title"]
        assert "Associate Programmer Analyst" in p["title"]
        assert p["years_experience"] == 3
        # projects: Presidio My-Orders Migration + Prima Web Menu MI-VI
        names = [proj["name"] for proj in p.get("projects", [])]
        assert "Presidio My-Orders Migration" in names
        assert "Prima Web Menu MI-VI" in names
        assert len(names) >= 2


# ---------- Helper: build a test PDF using reportlab ----------
def _make_pdf_bytes(text: str = "Mohd Amir\n.NET Developer\nC#, ASP.NET Core, React, SQL Server\nImpressico Business Solutions") -> bytes:
    from io import BytesIO
    from reportlab.pdfgen import canvas
    from reportlab.lib.pagesizes import letter
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    y = 750
    for line in text.split("\n"):
        c.drawString(72, y, line)
        y -= 20
    c.showPage()
    c.save()
    return buf.getvalue()


def _make_empty_pdf_bytes() -> bytes:
    """A PDF that has a page but no extractable text."""
    from io import BytesIO
    from reportlab.pdfgen import canvas
    from reportlab.lib.pagesizes import letter
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    c.showPage()
    c.save()
    return buf.getvalue()


# ---------- Resume Upload ----------
class TestResumeUpload:
    def test_upload_pdf_success(self, auth_token):
        pdf_bytes = _make_pdf_bytes()
        files = {"file": ("resume.pdf", pdf_bytes, "application/pdf")}
        r = requests.post(f"{API}/resume/upload",
                          headers={"Authorization": f"Bearer {auth_token}"},
                          files=files, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "id" in data and data["id"]
        assert data["filename"] == "resume.pdf"
        assert isinstance(data["chars"], int) and data["chars"] > 0
        assert "Mohd Amir" in data["preview"] or "C#" in data["preview"]

    def test_upload_non_pdf_rejected(self, auth_token):
        files = {"file": ("notes.txt", b"hello not a pdf", "text/plain")}
        r = requests.post(f"{API}/resume/upload",
                          headers={"Authorization": f"Bearer {auth_token}"},
                          files=files, timeout=30)
        assert r.status_code == 400
        assert "PDF" in r.json().get("detail", "")

    def test_upload_empty_pdf_rejected(self, auth_token):
        pdf_bytes = _make_empty_pdf_bytes()
        files = {"file": ("empty.pdf", pdf_bytes, "application/pdf")}
        r = requests.post(f"{API}/resume/upload",
                          headers={"Authorization": f"Bearer {auth_token}"},
                          files=files, timeout=30)
        assert r.status_code == 400
        detail = r.json().get("detail", "")
        assert "No extractable" in detail or "parsing" in detail.lower()

    def test_current_resume_returns_active(self, auth_token):
        # ensure at least one uploaded
        pdf_bytes = _make_pdf_bytes("TEST_Current Active Resume\nC#, .NET Core")
        files = {"file": ("active.pdf", pdf_bytes, "application/pdf")}
        up = requests.post(f"{API}/resume/upload",
                           headers={"Authorization": f"Bearer {auth_token}"},
                           files=files, timeout=30)
        assert up.status_code == 200
        # fetch current
        r = requests.get(f"{API}/resume/current",
                         headers={"Authorization": f"Bearer {auth_token}"},
                         timeout=30)
        assert r.status_code == 200
        cur = r.json()
        assert cur.get("filename") == "active.pdf"
        assert cur.get("id") == up.json()["id"]
        assert "C#" in cur.get("resume_text", "")
        # is_active flag
        assert cur.get("is_active", True) == True


# ---------- Agent / digest ----------
class TestAgent:
    def test_agent_status_has_kit_counts(self, headers):
        r = requests.get(f"{API}/agent/status", headers=headers, timeout=30)
        assert r.status_code == 200
        s = r.json()
        assert "pending_kits" in s
        assert "applied_kits" in s
        assert isinstance(s["pending_kits"], int)
        assert isinstance(s["applied_kits"], int)

    def test_send_digest_graceful_noop(self, headers):
        r = requests.post(f"{API}/agent/send-digest", headers=headers, json={}, timeout=30)
        # Must NOT be 500 even without RESEND_API_KEY
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("sent") == False
        reason = body.get("reason", "")
        # accept either the explicit RESEND message or "no new kits" if DB empty
        assert "RESEND_API_KEY" in reason or "no" in reason.lower()

    def test_agent_run_starts(self, headers):
        r = requests.post(f"{API}/agent/run", headers=headers, timeout=30)
        assert r.status_code == 200
        body = r.json()
        assert body.get("started") == True
