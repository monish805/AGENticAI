import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { jobsApi, aiApi } from "@/lib/api";
import { Copy, EnvelopeSimple, LinkedinLogo, Handshake, FileText } from "@phosphor-icons/react";
import { toast } from "sonner";

const TABS = [
  { key: "cover_letter", label: "Cover Letter", icon: FileText },
  { key: "recruiter_message", label: "Recruiter DM", icon: EnvelopeSimple },
  { key: "linkedin_message", label: "LinkedIn", icon: LinkedinLogo },
  { key: "referral_request", label: "Referral", icon: Handshake },
];

export default function CoverLetter() {
  const [params] = useSearchParams();
  const jobId = params.get("job");
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(jobId || "");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("cover_letter");

  useEffect(() => { jobsApi.list().then(setJobs); }, []);

  const generate = async () => {
    if (!selected) { toast.error("Select a job first"); return; }
    setLoading(true);
    try {
      const r = await aiApi.coverLetter({ job_id: selected });
      setData(r);
      toast.success("Generated all 4 variants");
    } catch { toast.error("Generation failed"); }
    finally { setLoading(false); }
  };

  const copy = () => {
    if (!data) return;
    navigator.clipboard.writeText(data[tab] || "");
    toast.success("Copied");
  };

  return (
    <div data-testid="cover-letter-page" className="space-y-6">
      <div>
        <div className="label-tag">Outreach</div>
        <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Cover Letter Studio</h1>
        <p className="text-sm text-zinc-500 mt-1">Generate personalized cover letters, recruiter DMs, LinkedIn notes and referral requests in one click.</p>
      </div>

      <div className="grid-card p-4 flex flex-wrap items-center gap-3">
        <select
          data-testid="cl-job-select"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="flex-1 min-w-[260px] border border-zinc-300 rounded-sm px-3 py-2 text-sm bg-white"
        >
          <option value="">— Select a job —</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.title} @ {j.company}</option>)}
        </select>
        <button
          data-testid="cl-generate"
          onClick={generate} disabled={loading}
          className="bg-[#0033FF] hover:bg-[#0028CC] disabled:opacity-60 text-white font-semibold text-sm py-2 px-4 rounded-sm"
        >{loading ? "Generating…" : "Generate with AI"}</button>
      </div>

      {data && (
        <div className="grid-card">
          <div className="flex border-b border-zinc-200">
            {TABS.map((t) => (
              <button
                key={t.key}
                data-testid={`cl-tab-${t.key}`}
                onClick={() => setTab(t.key)}
                className={`px-5 py-3 text-sm font-semibold inline-flex items-center gap-2 border-b-2 transition-all ${
                  tab === t.key ? "border-[#0033FF] text-zinc-950" : "border-transparent text-zinc-500 hover:text-zinc-900"
                }`}
              >
                <t.icon size={14} weight="bold" /> {t.label}
              </button>
            ))}
          </div>
          <div className="p-6 relative">
            <button
              data-testid="cl-copy"
              onClick={copy}
              className="absolute top-4 right-4 text-xs inline-flex items-center gap-1 border border-zinc-200 px-2.5 py-1.5 rounded-sm hover:bg-zinc-50"
            >
              <Copy size={12} weight="bold" /> Copy
            </button>
            <pre data-testid="cl-output" className="text-sm font-sans text-zinc-800 leading-relaxed whitespace-pre-wrap pr-20">{data[tab]}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
