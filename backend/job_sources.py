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


async def fetch_jsearch() -> list[dict]:
    """JSearch (RapidAPI) — aggregates LinkedIn, Indeed, Glassdoor, ZipRecruiter.
    No-op if RAPIDAPI_KEY missing. Free tier: 150 requests/month."""
    import os
    key = os.environ.get("RAPIDAPI_KEY")
    if not key:
        return []
    queries = [
        ".net developer in India",
        "asp.net core developer in India",
        "full stack developer .net react in India",
    ]
    out = []
    try:
        async with httpx.AsyncClient(timeout=25.0, headers={
            "X-RapidAPI-Key": key,
            "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
        }) as c:
            for q in queries:
                r = await c.get("https://jsearch.p.rapidapi.com/search", params={
                    "query": q, "page": "1", "num_pages": "1", "date_posted": "week",
                })
                if r.status_code != 200:
                    print(f"JSearch {r.status_code}: {r.text[:120]}")
                    continue
                data = r.json()
                for j in data.get("data", []):
                    title = j.get("job_title", "")
                    desc = j.get("job_description", "") or ""
                    if not _matches(f"{title} {desc[:500]}"):
                        continue
                    skills_raw = j.get("job_required_skills") or []
                    out.append({
                        "external_id": f"jsearch-{j.get('job_id')}",
                        "title": title,
                        "company": j.get("employer_name", "Unknown"),
                        "location": _jsearch_loc(j),
                        "remote": bool(j.get("job_is_remote", False)),
                        "source": (j.get("job_publisher") or "LinkedIn"),
                        "url": j.get("job_apply_link") or j.get("job_google_link") or "",
                        "salary": _jsearch_salary(j),
                        "description": _clean(desc)[:1500],
                        "skills": [s for s in skills_raw if s][:10] or _extract_skills(desc),
                        "experience": "3-5 Years",
                        "posted": (j.get("job_posted_at_datetime_utc") or "")[:10] or "Recently",
                    })
        return out[:50]
    except Exception as e:
        print(f"JSearch error: {e}")
        return []


def _jsearch_loc(j: dict) -> str:
    parts = [j.get("job_city"), j.get("job_state"), j.get("job_country")]
    return ", ".join([p for p in parts if p]) or "Remote"


def _jsearch_salary(j: dict) -> str:
    lo = j.get("job_min_salary"); hi = j.get("job_max_salary")
    cur = j.get("job_salary_currency", "")
    if lo and hi:
        return f"{cur} {int(lo/1000)}k-{int(hi/1000)}k"
    return j.get("job_salary_period", "Not disclosed") or "Not disclosed"


def _extract_skills(text: str) -> list[str]:
    text = (text or "").lower()
    candidates = ["asp.net core", "asp.net", ".net core", "c#", "react", "javascript",
                  "sql server", "entity framework", "microservices", "azure", "rest api",
                  "elasticsearch", "opensearch", "clean architecture"]
    return [c.title() for c in candidates if c in text][:8]


async def fetch_all() -> list[dict]:
    results = await asyncio.gather(
        fetch_remoteok(), fetch_arbeitnow(), fetch_remotive(), fetch_jsearch(),
        return_exceptions=True,
    )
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
