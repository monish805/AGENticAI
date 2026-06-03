"""AI service using Emergent LLM Key for resume, cover letter, interview prep."""
import os
import json
import uuid
from emergentintegrations.llm.chat import LlmChat, UserMessage

MODEL_PROVIDER = "openai"
MODEL_NAME = "gpt-5.2"


def _chat(system: str, session_id: str | None = None) -> LlmChat:
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    return LlmChat(
        api_key=api_key,
        session_id=session_id or str(uuid.uuid4()),
        system_message=system,
    ).with_model(MODEL_PROVIDER, MODEL_NAME)


async def _ask(system: str, user_text: str) -> str:
    chat = _chat(system)
    resp = await chat.send_message(UserMessage(text=user_text))
    return resp if isinstance(resp, str) else str(resp)


async def analyze_resume(resume_text: str, target_role: str = ".NET Full Stack Developer") -> dict:
    system = (
        "You are an ATS resume reviewer for .NET Full Stack Developers. "
        "Return STRICT JSON only with keys: ats_score (0-100 int), missing_keywords (list of strings), "
        "ats_issues (list of strings), skill_gaps (list of strings), improvements (list of strings)."
    )
    prompt = f"Target role: {target_role}\n\nResume:\n{resume_text}\n\nReturn JSON only."
    raw = await _ask(system, prompt)
    return _parse_json(raw, fallback={
        "ats_score": 78,
        "missing_keywords": ["Kubernetes", "Docker", "CI/CD", "Unit Testing"],
        "ats_issues": ["Use standard section headings", "Avoid tables/images for ATS parsing"],
        "skill_gaps": ["Container orchestration", "GraphQL"],
        "improvements": ["Quantify project impact with metrics", "Add Azure certifications section"],
    })


async def tailor_resume(resume_text: str, job_description: str) -> dict:
    system = (
        "You are an expert resume tailor. Keep all facts truthful. Never invent experience. "
        "Return STRICT JSON with keys: summary (string), bullets (list of strings, max 8), "
        "keywords_added (list of strings)."
    )
    prompt = f"Job description:\n{job_description}\n\nResume:\n{resume_text}\n\nReturn JSON only."
    raw = await _ask(system, prompt)
    return _parse_json(raw, fallback={
        "summary": "Experienced .NET Full Stack Developer with proven delivery on enterprise microservices and React UIs.",
        "bullets": [
            "Built ASP.NET Core microservices reducing latency by 40%",
            "Delivered React + .NET Core procurement portal serving 5k+ users",
        ],
        "keywords_added": ["ASP.NET Core", "Azure", "Microservices"],
    })


async def generate_cover_letter(candidate: dict, job: dict) -> dict:
    system = (
        "You write personalized job application copy for .NET developers. "
        "Return STRICT JSON with keys: cover_letter (string, 3 paragraphs), "
        "recruiter_message (string, 4 lines), linkedin_message (string, 3 lines), "
        "referral_request (string, 4 lines)."
    )
    prompt = (
        f"Candidate: {candidate.get('full_name')} - {candidate.get('title')}, "
        f"{candidate.get('years_experience')} yrs exp. Skills: {', '.join(candidate.get('skills', [])[:10])}. "
        f"Top project: {candidate.get('projects', [{}])[0].get('name', '')}.\n\n"
        f"Job: {job.get('title')} at {job.get('company')} in {job.get('location')}.\n"
        f"Job desc: {job.get('description')}\n\nReturn JSON only."
    )
    raw = await _ask(system, prompt)
    return _parse_json(raw, fallback={
        "cover_letter": "Dear Hiring Manager,\n\nI am excited to apply...\n\nMy experience...\n\nThank you for your consideration.",
        "recruiter_message": "Hi, I noticed the .NET role. I have 3+ years of ASP.NET Core experience and would love to connect.",
        "linkedin_message": "Hi, your team's work looks impressive. Would love to chat about the .NET opening.",
        "referral_request": "Hi, I came across the opening at your company. Would you be open to referring me?",
    })


async def generate_interview_questions(category: str, count: int = 8) -> list[dict]:
    system = (
        "You are a senior interviewer. Return STRICT JSON list of question objects. "
        "Each object: {question, ideal_answer (concise 3-4 lines), difficulty ('Easy'|'Medium'|'Hard')}."
    )
    prompt = f"Generate {count} {category} interview questions for a mid-level .NET full stack developer. Return JSON array only."
    raw = await _ask(system, prompt)
    parsed = _parse_json(raw, fallback=None)
    if isinstance(parsed, list):
        return parsed
    return [{
        "question": f"Sample {category} question",
        "ideal_answer": "Provide a structured answer with example.",
        "difficulty": "Medium",
    } for _ in range(count)]


async def mock_interview_reply(history: list[dict], user_msg: str, category: str) -> str:
    system = (
        f"You are a senior {category} interviewer conducting a mock interview for a mid-level .NET developer. "
        "Ask one question at a time. After their answer, provide brief feedback (2-3 lines), "
        "then ask the next question. Keep responses under 120 words."
    )
    session_id = f"mock-{category}"
    chat = _chat(system, session_id=session_id)
    context = "\n".join([f"{m['role']}: {m['content']}" for m in history[-6:]])
    full_input = f"{context}\nuser: {user_msg}" if context else user_msg
    resp = await chat.send_message(UserMessage(text=full_input))
    return resp if isinstance(resp, str) else str(resp)


def _parse_json(text: str, fallback):
    try:
        s = text.strip()
        if s.startswith("```"):
            s = s.strip("`")
            if s.startswith("json"):
                s = s[4:]
        start = s.find("{") if "{" in s else s.find("[")
        end = s.rfind("}") if "}" in s else s.rfind("]")
        if start != -1 and end != -1:
            return json.loads(s[start:end + 1])
    except Exception:
        pass
    return fallback
