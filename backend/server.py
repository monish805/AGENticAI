from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import jwt
import bcrypt
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta

from seed_data import CANDIDATE_PROFILE, SEED_JOBS
from ai_service import (
    analyze_resume, tailor_resume, generate_cover_letter,
    generate_interview_questions, mock_interview_reply,
)
from agent import run_agent, start_scheduler, get_status as agent_status
from email_service import send_digest
from pdf_utils import parse_pdf_bytes
from fastapi import UploadFile, File

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
JWT_EXPIRE_HOURS = 24 * 7

app = FastAPI(title="CareerPilot AI")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("careerpilot")


# ---------- Models ----------
class SignupIn(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    title: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    summary: Optional[str] = None
    skills: Optional[List[str]] = None
    years_experience: Optional[int] = None


class ResumeAnalyzeIn(BaseModel):
    resume_text: str
    target_role: Optional[str] = ".NET Full Stack Developer"


class TailorIn(BaseModel):
    resume_text: str
    job_id: str


class CoverLetterIn(BaseModel):
    job_id: str


class InterviewQuestionsIn(BaseModel):
    category: str
    count: int = 8


class MockMsgIn(BaseModel):
    category: str
    history: List[dict] = []
    message: str


class ApplicationCreate(BaseModel):
    job_id: str
    status: str = "Saved"  # Saved | Applied | Interview | Rejected | Offer
    notes: Optional[str] = ""


class ApplicationUpdate(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = None


# ---------- Helpers ----------
def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_pw(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def make_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def current_user(creds: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


# ---------- Auth ----------
@api_router.post("/auth/signup", response_model=TokenOut)
async def signup(body: SignupIn):
    existing = await db.users.find_one({"email": body.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    profile = {**CANDIDATE_PROFILE, "full_name": body.full_name or CANDIDATE_PROFILE["full_name"], "email": body.email}
    doc = {
        "id": user_id,
        "email": body.email,
        "password": hash_pw(body.password),
        "profile": profile,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    token = make_token(user_id, body.email)
    return TokenOut(access_token=token, user={"id": user_id, "email": body.email, "profile": profile})


@api_router.post("/auth/login", response_model=TokenOut)
async def login(body: LoginIn):
    user = await db.users.find_one({"email": body.email})
    if not user or not verify_pw(body.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = make_token(user["id"], user["email"])
    return TokenOut(access_token=token, user={"id": user["id"], "email": user["email"], "profile": user.get("profile", CANDIDATE_PROFILE)})


@api_router.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return user


# ---------- Profile ----------
@api_router.get("/profile")
async def get_profile(user: dict = Depends(current_user)):
    return user.get("profile", CANDIDATE_PROFILE)


@api_router.put("/profile")
async def update_profile(body: ProfileUpdate, user: dict = Depends(current_user)):
    updates = {f"profile.{k}": v for k, v in body.model_dump(exclude_none=True).items()}
    await db.users.update_one({"id": user["id"]}, {"$set": updates})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return updated["profile"]


# ---------- Jobs ----------
@api_router.get("/jobs")
async def list_jobs(
    location: Optional[str] = None,
    source: Optional[str] = None,
    remote: Optional[bool] = None,
    q: Optional[str] = None,
):
    jobs = await db.jobs.find({}, {"_id": 0}).to_list(500)
    if location:
        jobs = [j for j in jobs if location.lower() in j["location"].lower()]
    if source:
        jobs = [j for j in jobs if j["source"].lower() == source.lower()]
    if remote is not None:
        jobs = [j for j in jobs if j["remote"] == remote]
    if q:
        ql = q.lower()
        jobs = [j for j in jobs if ql in j["title"].lower() or ql in j["company"].lower() or any(ql in s.lower() for s in j["skills"])]
    return jobs


@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str):
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


# ---------- Applications ----------
@api_router.get("/applications")
async def list_apps(user: dict = Depends(current_user)):
    apps = await db.applications.find({"user_id": user["id"]}, {"_id": 0}).to_list(500)
    # join job info
    for a in apps:
        job = await db.jobs.find_one({"id": a["job_id"]}, {"_id": 0})
        a["job"] = job
    return apps


@api_router.post("/applications")
async def create_app(body: ApplicationCreate, user: dict = Depends(current_user)):
    existing = await db.applications.find_one({"user_id": user["id"], "job_id": body.job_id})
    if existing:
        await db.applications.update_one(
            {"id": existing["id"]},
            {"$set": {"status": body.status, "notes": body.notes, "updated_at": datetime.now(timezone.utc).isoformat()}},
        )
        return await db.applications.find_one({"id": existing["id"]}, {"_id": 0})
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "job_id": body.job_id,
        "status": body.status,
        "notes": body.notes,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.applications.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}


@api_router.put("/applications/{app_id}")
async def update_app(app_id: str, body: ApplicationUpdate, user: dict = Depends(current_user)):
    updates = {k: v for k, v in body.model_dump(exclude_none=True).items()}
    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = await db.applications.update_one({"id": app_id, "user_id": user["id"]}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    return await db.applications.find_one({"id": app_id}, {"_id": 0})


@api_router.delete("/applications/{app_id}")
async def delete_app(app_id: str, user: dict = Depends(current_user)):
    await db.applications.delete_one({"id": app_id, "user_id": user["id"]})
    return {"ok": True}


# ---------- Dashboard ----------
@api_router.get("/dashboard/stats")
async def dashboard(user: dict = Depends(current_user)):
    apps = await db.applications.find({"user_id": user["id"]}, {"_id": 0}).to_list(500)
    by_status = {"Saved": 0, "Applied": 0, "Interview": 0, "Rejected": 0, "Offer": 0}
    for a in apps:
        by_status[a.get("status", "Saved")] = by_status.get(a.get("status", "Saved"), 0) + 1
    total = len(apps)
    interview_rate = round((by_status["Interview"] + by_status["Offer"]) / total * 100, 1) if total else 0
    offer_rate = round(by_status["Offer"] / total * 100, 1) if total else 0
    # latest resume ats score
    resume = await db.resumes.find_one({"user_id": user["id"]}, {"_id": 0}, sort=[("created_at", -1)])
    return {
        "total_applications": total,
        "by_status": by_status,
        "interview_rate": interview_rate,
        "offer_rate": offer_rate,
        "latest_ats_score": (resume or {}).get("ats_score", 0),
        "avg_match": _avg_match(apps),
    }


def _avg_match(apps):
    return 0  # placeholder; computed in jobs join client-side


# ---------- AI: Resume ----------
@api_router.post("/ai/resume/analyze")
async def ai_resume_analyze(body: ResumeAnalyzeIn, user: dict = Depends(current_user)):
    result = await analyze_resume(body.resume_text, body.target_role or ".NET Full Stack Developer")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "resume_text": body.resume_text,
        "ats_score": result.get("ats_score", 0),
        "analysis": result,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.resumes.insert_one(doc)
    return result


@api_router.post("/ai/resume/tailor")
async def ai_resume_tailor(body: TailorIn, user: dict = Depends(current_user)):
    job = await db.jobs.find_one({"id": body.job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    jd = f"{job['title']} at {job['company']}. {job['description']} Skills: {', '.join(job['skills'])}"
    return await tailor_resume(body.resume_text, jd)


# ---------- AI: Cover Letter ----------
@api_router.post("/ai/cover-letter")
async def ai_cover_letter(body: CoverLetterIn, user: dict = Depends(current_user)):
    job = await db.jobs.find_one({"id": body.job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    candidate = user.get("profile", CANDIDATE_PROFILE)
    return await generate_cover_letter(candidate, job)


# ---------- AI: Interview ----------
@api_router.post("/ai/interview/questions")
async def ai_interview_questions(body: InterviewQuestionsIn, user: dict = Depends(current_user)):
    return await generate_interview_questions(body.category, body.count)


@api_router.post("/ai/interview/mock")
async def ai_interview_mock(body: MockMsgIn, user: dict = Depends(current_user)):
    reply = await mock_interview_reply(body.history, body.message, body.category)
    return {"reply": reply}


# ---------- Agentic auto-apply ----------
@api_router.get("/agent/status")
async def get_agent_status(user: dict = Depends(current_user)):
    s = agent_status()
    s["pending_kits"] = await db.apply_kits.count_documents({"status": "ready"})
    s["applied_kits"] = await db.apply_kits.count_documents({"status": "applied"})
    return s


@api_router.post("/agent/run")
async def trigger_agent(user: dict = Depends(current_user)):
    """Run the agent cycle now (background)."""
    import asyncio
    asyncio.create_task(run_agent(top_n_kits=5))
    return {"started": True, "message": "Agent running in background. Refresh status in 30-60s."}


@api_router.get("/agent/kits")
async def list_kits(user: dict = Depends(current_user)):
    kits = await db.apply_kits.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    for k in kits:
        k["job"] = await db.jobs.find_one({"id": k["job_id"]}, {"_id": 0})
    return kits


@api_router.get("/agent/kits/{kit_id}")
async def get_kit(kit_id: str, user: dict = Depends(current_user)):
    kit = await db.apply_kits.find_one({"id": kit_id}, {"_id": 0})
    if not kit:
        raise HTTPException(status_code=404, detail="Kit not found")
    kit["job"] = await db.jobs.find_one({"id": kit["job_id"]}, {"_id": 0})
    return kit


class KitStatusIn(BaseModel):
    status: str  # applied | skipped | ready


class DigestSendIn(BaseModel):
    email: Optional[str] = None  # if omitted use logged-in user's email


@api_router.put("/agent/kits/{kit_id}/status")
async def update_kit(kit_id: str, body: KitStatusIn, user: dict = Depends(current_user)):
    kit = await db.apply_kits.find_one({"id": kit_id})
    if not kit:
        raise HTTPException(status_code=404, detail="Kit not found")
    await db.apply_kits.update_one({"id": kit_id}, {"$set": {"status": body.status}})
    # auto-create application record if marked applied
    if body.status == "applied":
        existing = await db.applications.find_one({"user_id": user["id"], "job_id": kit["job_id"]})
        if not existing:
            await db.applications.insert_one({
                "id": str(uuid.uuid4()),
                "user_id": user["id"],
                "job_id": kit["job_id"],
                "status": "Applied",
                "notes": "Auto-applied via AI Agent",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            })
    return {"ok": True, "status": body.status}


# ---------- PDF resume upload ----------
@api_router.post("/resume/upload")
async def upload_resume(file: UploadFile = File(...), user: dict = Depends(current_user)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files supported")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 5 MB)")
    text = ""
    try:
        text = parse_pdf_bytes(data)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"PDF parsing failed: {e}")
    if not text.strip():
        raise HTTPException(status_code=400, detail="No extractable text in PDF")
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "filename": file.filename,
        "resume_text": text,
        "is_active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    # mark previous resumes inactive
    await db.uploaded_resumes.update_many({"user_id": user["id"]}, {"$set": {"is_active": False}})
    await db.uploaded_resumes.insert_one(doc)
    return {"id": doc["id"], "filename": file.filename, "chars": len(text), "preview": text[:600]}


@api_router.get("/resume/current")
async def current_resume(user: dict = Depends(current_user)):
    doc = await db.uploaded_resumes.find_one({"user_id": user["id"], "is_active": True}, {"_id": 0})
    return doc or {"id": None, "resume_text": "", "filename": None}


# ---------- Email digest ----------
@api_router.post("/agent/send-digest")
async def send_digest_now(body: DigestSendIn, user: dict = Depends(current_user)):
    recipient = body.email or user.get("email")
    kits = await db.apply_kits.find({"status": "ready"}, {"_id": 0}).sort("created_at", -1).limit(10).to_list(10)
    for k in kits:
        k["job"] = await db.jobs.find_one({"id": k["job_id"]}, {"_id": 0})
    result = await send_digest(recipient, kits)
    return result


# ---------- Startup: seed ----------
@app.on_event("startup")
async def seed():
    count = await db.jobs.count_documents({})
    if count == 0:
        docs = []
        for j in SEED_JOBS:
            docs.append({"id": str(uuid.uuid4()), **j, "created_at": datetime.now(timezone.utc).isoformat()})
        await db.jobs.insert_many(docs)
        logger.info("Seeded %d jobs", len(docs))
    # ensure demo user exists OR refresh profile to latest seed
    demo_email = "candidate@careerpilot.ai"
    demo_user = await db.users.find_one({"email": demo_email})
    if not demo_user:
        user_id = str(uuid.uuid4())
        demo_password = os.environ.get("DEMO_PASSWORD", "CareerPilot2026!")
        await db.users.insert_one({
            "id": user_id,
            "email": demo_email,
            "password": hash_pw(demo_password),
            "profile": CANDIDATE_PROFILE,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded demo user: %s", demo_email)
    else:
        await db.users.update_one({"email": demo_email}, {"$set": {"profile": CANDIDATE_PROFILE}})
        logger.info("Refreshed demo user profile")
    # start the daily agent scheduler
    start_scheduler(db, interval_hours=24)


@app.on_event("shutdown")
async def shutdown():
    client.close()


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
