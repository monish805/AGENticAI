"""Free job sources — no API keys needed. Fetches .NET / full stack roles from
RemoteOK, Arbeitnow and Remotive public APIs.
"""
import httpx
import asyncio
from datetime import datetime, timezone

TARGET_KEYWORDS = [
    ".net", "asp.net", "c#", "csharp", "full stack", "fullstack",
    "react", "backend", "software engineer", "azure",
]

DEFAULT_LOCATIONS = ["Remote", "Bengaluru", "Hyderabad", "Pune", "Delhi", "Noida", "Gurugram", "Mumbai", "Chennai"]


def _matches(text: str) -> bool:
    t = (text or "").lower()
    return any(k in t for k in TARGET_KEYWORDS)


async def fetch_remoteok() -> list[dict]:
    """RemoteOK free public API — https://remoteok.com/api"""
    try:
        async with httpx.AsyncClient(timeout=20.0, headers={"User-Agent": "CareerPilotAI/1.0"}) as c:
            r = await c.get("https://remoteok.com/api")
            data = r.json()
        jobs = []
        for j in data:
            if not isinstance(j, dict) or "id" not in j:
                continue
            title = j.get("position", "")
            desc = j.get("description", "") or ""
            tags = j.get("tags", []) or []
            combined = f"{title} {' '.join(tags)} {desc[:500]}"
            if not _matches(combined):
                continue
            jobs.append({
                "external_id": f"remoteok-{j.get('id')}",
                "title": title,
                "company": j.get("company", "Unknown"),
                "location": j.get("location") or "Remote",
                "remote": True,
                "source": "RemoteOK",
                "url": j.get("url") or j.get("apply_url") or "",
                "salary": _salary(j.get("salary_min"), j.get("salary_max")),
                "description": _clean(desc)[:1200],
                "skills": tags[:10],
                "experience": "3-5 Years",
                "posted": _posted(j.get("date")),
            })
        return jobs[:30]
    except Exception as e:
        print(f"RemoteOK fetch error: {e}")
        return []


async def fetch_arbeitnow() -> list[dict]:
    """Arbeitnow free public API — https://www.arbeitnow.com/api/job-board-api"""
    try:
        async with httpx.AsyncClient(timeout=20.0) as c:
            r = await c.get("https://www.arbeitnow.com/api/job-board-api")
            data = r.json()
        jobs = []
        for j in data.get("data", []):
            title = j.get("title", "")
            desc = j.get("description", "") or ""
            tags = j.get("tags", []) or []
            combined = f"{title} {' '.join(tags)} {desc[:500]}"
            if not _matches(combined):
                continue
            jobs.append({
                "external_id": f"arbeitnow-{j.get('slug')}",
                "title": title,
                "company": j.get("company_name", "Unknown"),
                "location": j.get("location") or "Remote",
                "remote": bool(j.get("remote", False)),
                "source": "Arbeitnow",
                "url": j.get("url", ""),
                "salary": "Not disclosed",
                "description": _clean(desc)[:1200],
                "skills": tags[:10],
                "experience": "3-5 Years",
                "posted": "Recently",
            })
        return jobs[:30]
    except Exception as e:
        print(f"Arbeitnow fetch error: {e}")
        return []


async def fetch_remotive() -> list[dict]:
    """Remotive free API — https://remotive.com/api/remote-jobs"""
    try:
        async with httpx.AsyncClient(timeout=20.0) as c:
            r = await c.get("https://remotive.com/api/remote-jobs", params={"category": "software-dev"})
            data = r.json()
        jobs = []
        for j in data.get("jobs", []):
            title = j.get("title", "")
            desc = j.get("description", "") or ""
            tags = j.get("tags", []) or []
            combined = f"{title} {' '.join(tags)} {desc[:500]}"
            if not _matches(combined):
                continue
            jobs.append({
                "external_id": f"remotive-{j.get('id')}",
                "title": title,
                "company": j.get("company_name", "Unknown"),
                "location": j.get("candidate_required_location") or "Remote",
                "remote": True,
                "source": "Remotive",
                "url": j.get("url", ""),
                "salary": j.get("salary") or "Not disclosed",
                "description": _clean(desc)[:1200],
                "skills": tags[:10],
                "experience": "3-5 Years",
                "posted": (j.get("publication_date") or "")[:10],
            })
        return jobs[:30]
    except Exception as e:
        print(f"Remotive fetch error: {e}")
        return []


async def fetch_all() -> list[dict]:
    results = await asyncio.gather(fetch_remoteok(), fetch_arbeitnow(), fetch_remotive(), return_exceptions=True)
    out = []
    for r in results:
        if isinstance(r, list):
            out.extend(r)
    # dedupe by external_id
    seen = set()
    unique = []
    for j in out:
        if j["external_id"] in seen:
            continue
        seen.add(j["external_id"])
        unique.append(j)
    return unique


def score_job(job: dict, candidate_skills: list[str]) -> dict:
    """Heuristic scoring based on candidate skills overlap with job tags/desc."""
    text = (job.get("title", "") + " " + " ".join(job.get("skills", [])) + " " + job.get("description", "")).lower()
    cand = [s.lower() for s in candidate_skills]
    hits = sum(1 for s in cand if s in text)
    overlap = min(100, int(hits / max(len(cand), 1) * 100 * 2.5))
    base = max(60, overlap)
    return {
        "match_overall": min(98, base),
        "match_skill": min(98, base + 2),
        "match_experience": 85,
        "match_tech": min(98, base + 1),
        "ats_score": min(95, base - 3),
    }


def _salary(lo, hi):
    if lo and hi:
        return f"${lo//1000}k-${hi//1000}k"
    if lo:
        return f"${lo//1000}k+"
    return "Not disclosed"


def _clean(html: str) -> str:
    import re
    return re.sub(r"<[^>]+>", " ", html or "").replace("&nbsp;", " ").strip()


def _posted(ts):
    try:
        return (ts or "")[:10]
    except Exception:
        return "Recently"
