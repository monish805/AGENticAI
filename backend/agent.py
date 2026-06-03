"""Background agent: fetches jobs daily, scores them, generates AI application
kits (tailored resume bullets + cover letter) for top matches automatically.
"""
import asyncio
import uuid
import logging
from datetime import datetime, timezone
from apscheduler.schedulers.asyncio import AsyncIOScheduler

from job_sources import fetch_all, score_job
from ai_service import tailor_resume, generate_cover_letter
from email_service import send_digest
from seed_data import CANDIDATE_PROFILE

log = logging.getLogger("agent")
_scheduler: AsyncIOScheduler | None = None
_db = None
_status = {
    "is_running": False,
    "last_run": None,
    "last_fetched": 0,
    "last_added": 0,
    "last_kits_built": 0,
    "next_run": None,
    "enabled": True,
}


def set_db(database):
    global _db
    _db = database


async def run_agent(top_n_kits: int = 5):
    """Single agent cycle: fetch jobs → score → save new ones → build apply-kits for top N."""
    if _status["is_running"]:
        log.info("Agent already running, skipping")
        return _status
    _status["is_running"] = True
    try:
        log.info("Agent cycle started")
        candidate = CANDIDATE_PROFILE
        jobs = await fetch_all()
        _status["last_fetched"] = len(jobs)

        added = 0
        new_ids = []
        for j in jobs:
            existing = await _db.jobs.find_one({"external_id": j["external_id"]})
            if existing:
                continue
            scores = score_job(j, candidate["skills"])
            doc = {
                "id": str(uuid.uuid4()),
                **j,
                **scores,
                "auto_fetched": True,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            await _db.jobs.insert_one(doc)
            new_ids.append(doc["id"])
            added += 1
        _status["last_added"] = added

        # Top-N by overall match — build kits
        top_jobs = await _db.jobs.find({"id": {"$in": new_ids}}, {"_id": 0}).sort("match_overall", -1).limit(top_n_kits).to_list(top_n_kits)
        kits_built = 0
        new_kits_for_email = []
        for job in top_jobs:
            try:
                # prefer user's uploaded resume text if present
                uploaded = await _db.uploaded_resumes.find_one({"is_active": True}, sort=[("created_at", -1)])
                resume_text = (uploaded or {}).get("resume_text") or _candidate_resume_text(candidate)
                jd = f"{job['title']} at {job['company']}. {job.get('description','')} Skills: {', '.join(job.get('skills', []))}"
                tailored, letters = await asyncio.gather(
                    tailor_resume(resume_text, jd),
                    generate_cover_letter(candidate, job),
                )
                kit = {
                    "id": str(uuid.uuid4()),
                    "job_id": job["id"],
                    "candidate_email": candidate["email"],
                    "tailored_resume": tailored,
                    "cover_letter": letters.get("cover_letter", ""),
                    "recruiter_message": letters.get("recruiter_message", ""),
                    "linkedin_message": letters.get("linkedin_message", ""),
                    "referral_request": letters.get("referral_request", ""),
                    "status": "ready",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                }
                await _db.apply_kits.update_one(
                    {"job_id": job["id"]}, {"$set": kit}, upsert=True
                )
                kits_built += 1
                new_kits_for_email.append({**kit, "job": job})
            except Exception as e:
                log.error(f"Kit gen failed for {job.get('title')}: {e}")
        _status["last_kits_built"] = kits_built
        _status["last_run"] = datetime.now(timezone.utc).isoformat()
        # send digest if configured
        if new_kits_for_email and candidate.get("email"):
            r = await send_digest(candidate["email"], new_kits_for_email)
            _status["last_email"] = r
        log.info(f"Agent cycle done: fetched={len(jobs)} added={added} kits={kits_built}")
        return _status
    finally:
        _status["is_running"] = False


def _candidate_resume_text(c: dict) -> str:
    skills = ", ".join(c.get("skills", []))
    projects = "\n".join([f"- {p['name']}: {p['description']}" for p in c.get("projects", [])])
    return f"""{c['full_name']} — {c['title']} ({c['years_experience']}+ yrs)
{c['location']} | {c['email']}

SUMMARY: {c['summary']}

SKILLS: {skills}

PROJECTS:
{projects}
"""


def start_scheduler(db, interval_hours: int = 24):
    global _scheduler
    set_db(db)
    if _scheduler and _scheduler.running:
        return
    _scheduler = AsyncIOScheduler(timezone="UTC")
    _scheduler.add_job(run_agent, "interval", hours=interval_hours, id="daily_agent", next_run_time=None)
    _scheduler.start()
    job = _scheduler.get_job("daily_agent")
    _status["next_run"] = job.next_run_time.isoformat() if job and job.next_run_time else None
    log.info("Agent scheduler started")


def schedule_next(seconds: int = 30):
    """Reschedule the recurring daily job."""
    if not _scheduler:
        return
    from datetime import timedelta
    job = _scheduler.reschedule_job("daily_agent", trigger="interval", hours=24)
    _status["next_run"] = job.next_run_time.isoformat() if job.next_run_time else None


def get_status() -> dict:
    return dict(_status)
