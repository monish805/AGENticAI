import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { jobsApi, appsApi, aiApi } from "@/lib/api";
import { ArrowLeft, BookmarkSimple, Sparkle, EnvelopeSimple, CheckCircle } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function JobDetail() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => { jobsApi.get(id).then(setJob); }, [id]);

  const save = async (status) => {
    if (status === "Saved") setSaving(true); else setApplying(true);
    try {
      await appsApi.create({ job_id: id, status });
      toast.success(`Marked as ${status}`);
    } catch (e) {
      toast.error("Failed to update");
    } finally { setSaving(false); setApplying(false); }
  };

  if (!job) return <div className="text-sm text-zinc-500">Loading job…</div>;

  return (
    <div data-testid="job-detail-page" className="space-y-6">
      <Link to="/app/jobs" data-testid="back-to-jobs" className="text-sm text-zinc-500 inline-flex items-center gap-1 hover:text-zinc-900">
        <ArrowLeft size={14} weight="bold" /> Back to jobs
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <div className="grid-card p-6">
            <div className="label-tag">{job.source} • {job.posted}</div>
            <h1 className="font-display text-3xl font-black tracking-tighter mt-1">{job.title}</h1>
            <div className="text-sm text-zinc-700 mt-1">{job.company} • {job.location} • {job.experience}</div>
            <div className="font-mono text-sm font-bold mt-1">{job.salary}</div>
            <div className="flex flex-wrap gap-2 mt-4">
              {job.skills.map((s) => (
                <span key={s} className="text-xs border border-zinc-200 px-2 py-1 font-medium">{s}</span>
              ))}
            </div>
            <div className="flex gap-2 mt-6">
              <button
                data-testid="save-job-btn"
                onClick={() => save("Saved")} disabled={saving}
                className="inline-flex items-center gap-2 bg-white border border-zinc-300 px-4 py-2 rounded-sm text-sm font-semibold hover:bg-zinc-50"
              >
                <BookmarkSimple size={14} weight="bold" /> {saving ? "Saving…" : "Save job"}
              </button>
              <button
                data-testid="mark-applied-btn"
                onClick={() => save("Applied")} disabled={applying}
                className="inline-flex items-center gap-2 bg-[#0033FF] hover:bg-[#0028CC] text-white px-4 py-2 rounded-sm text-sm font-semibold"
              >
                <CheckCircle size={14} weight="bold" /> {applying ? "Marking…" : "Mark applied"}
              </button>
              <Link
                to={`/app/cover-letter?job=${job.id}`} data-testid="generate-letter-link"
                className="inline-flex items-center gap-2 bg-zinc-950 text-white px-4 py-2 rounded-sm text-sm font-semibold hover:bg-zinc-800"
              >
                <EnvelopeSimple size={14} weight="bold" /> Cover letter
              </Link>
              <Link
                to={`/app/resume?job=${job.id}`} data-testid="tailor-resume-link"
                className="inline-flex items-center gap-2 bg-white border border-zinc-300 px-4 py-2 rounded-sm text-sm font-semibold hover:bg-zinc-50"
              >
                <Sparkle size={14} weight="bold" /> Tailor resume
              </Link>
            </div>
          </div>

          <div className="grid-card p-6">
            <div className="label-tag">Job description</div>
            <h2 className="font-display text-xl font-bold tracking-tight mt-1">About the role</h2>
            <p className="text-sm text-zinc-700 mt-3 leading-relaxed whitespace-pre-line">{job.description}</p>
          </div>
        </div>

        {/* Match breakdown */}
        <div className="space-y-4">
          <div className="grid-card p-6">
            <div className="label-tag">AI match analysis</div>
            <h2 className="font-display text-xl font-bold tracking-tight mt-1">Match breakdown</h2>
            <MatchBar label="Overall" pct={job.match_overall} />
            <MatchBar label="Skills" pct={job.match_skill} />
            <MatchBar label="Experience" pct={job.match_experience} />
            <MatchBar label="Technology" pct={job.match_tech} />
            <div className="mt-4 pt-4 border-t border-zinc-200 flex items-center justify-between">
              <span className="label-tag">ATS Compatibility</span>
              <span className="font-mono text-xl font-black">{job.ats_score}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MatchBar({ label, pct }) {
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-zinc-700">{label}</span>
        <span className="font-mono font-bold">{pct}%</span>
      </div>
      <div className="h-2 bg-zinc-100 rounded-sm mt-1 overflow-hidden">
        <div className="h-full bg-[#0033FF]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
