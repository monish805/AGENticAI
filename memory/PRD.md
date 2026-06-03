# CareerPilot AI - PRD

## Problem statement (verbatim summary)
Build CareerPilot AI — a SaaS for a .NET Full Stack Developer (3+ yrs) covering job discovery (LinkedIn/Naukri/Indeed/Glassdoor/Wellfound/Monster/ZipRecruiter), resume intelligence, AI job matching, resume tailoring, cover letters, interview prep, application tracking, dashboard analytics. Originally specified ASP.NET 8 + SQL Server stack; built on platform stack: React + FastAPI + MongoDB.

## Architecture
- Backend: FastAPI + MongoDB + JWT auth
- Frontend: React + Tailwind + Shadcn + Phosphor icons, Chivo/IBM Plex Sans fonts
- AI: Emergent Universal LLM Key with gpt-5.2 via emergentintegrations
- Seed data: 12 curated .NET jobs across 7 sources, pre-seeded candidate profile

## User personas
- Mid-level .NET full stack developer (Arjun Sharma demo profile)

## Core requirements (static)
- Job discovery & filtering, AI match %, resume analysis, resume tailoring, cover letters (4 variants), interview prep + mock interview chat, application tracker (kanban), dashboard

## What's been implemented (2026-02)
- JWT auth (signup/login) + pre-seeded demo user
- Jobs API + 12 seed jobs with match/ATS scores
- Application CRUD (Saved/Applied/Interview/Rejected/Offer)
- Dashboard analytics + recharts funnel
- AI: resume analyze, resume tailor, cover letter (4 variants), interview Q gen, mock interview chat
- All 8 pages: Login, Signup, Dashboard, Jobs, Job Detail, Resume, Cover Letter, Interview, Applications, Profile

## Backlog (P1 next)
- P1: PDF resume upload + parsing
- P1: Real job scraping integrations (paid APIs)
- P1: Application auto-fill via browser extension
- P2: Email notifications for stage changes
- P2: Stripe paid plans for unlimited AI generations
- P2: Calendar reminders for interviews
