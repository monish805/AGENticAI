import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "@/lib/api";
import { toast } from "sonner";
import {
  Robot, Lightning, CheckCircle, ArrowSquareOut, Copy, Sparkle,
  ClockCounterClockwise, Rocket, X,
} from "@phosphor-icons/react";

export default function Agent() {
  const [status, setStatus] = useState(null);
  const [kits, setKits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [activeKit, setActiveKit] = useState(null);

  const loadAll = async () => {
    const [s, k] = await Promise.all([
      client.get("/agent/status").then((r) => r.data),
      client.get("/agent/kits").then((r) => r.data),
    ]);
    setStatus(s); setKits(k);
  };

  useEffect(() => {
    loadAll();
    const t = setInterval(loadAll, 8000);
    return () => clearInterval(t);
  }, []);

  const triggerRun = async () => {
    setRunning(true);
    try {
      await client.post("/agent/run");
      toast.success("Agent started — fetching jobs from RemoteOK, Arbeitnow, Remotive…");
      setTimeout(loadAll, 4000);
    } catch { toast.error("Agent trigger failed"); }
    finally { setTimeout(() => setRunning(false), 5000); }
  };

  const setKitStatus = async (kitId, status) => {
    await client.put(`/agent/kits/${kitId}/status`, { status });
    toast.success(status === "applied" ? "Marked applied ✓" : "Skipped");
    if (activeKit?.id === kitId) setActiveKit(null);
    loadAll();
  };

  const readyKits = kits.filter((k) => k.status === "ready");
  const appliedKits = kits.filter((k) => k.status === "applied");

  return (
    <div data-testid="agent-page" className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="label-tag inline-flex items-center gap-1.5"><Robot size={12} weight="bold" /> Autonomous mode</div>
          <h1 className="font-display text-4xl font-black tracking-tighter mt-1">AI Job Agent</h1>
          <p className="text-sm text-zinc-500 mt-1 max-w-2xl">
            Free agent that pulls real jobs daily from <strong>RemoteOK + Arbeitnow + Remotive</strong>, scores them
            against your .NET profile, and prepares a 1-click apply kit (tailored resume + cover letter) for each top match. Zero API keys, zero cost.
          </p>
        </div>
        <button
          data-testid="run-agent-btn"
          onClick={triggerRun} disabled={running || status?.is_running}
          className="bg-[#0033FF] hover:bg-[#0028CC] disabled:opacity-50 text-white font-semibold text-sm px-5 py-3 rounded-sm inline-flex items-center gap-2"
        >
          <Lightning size={16} weight="bold" />
          {status?.is_running ? "Agent running…" : "Run agent now"}
        </button>
      </div>

      {/* Email digest action */}
      <div className="grid-card p-4 flex items-center justify-between gap-3 flex-wrap">
        <div className="text-sm">
          <span className="label-tag">Daily email digest</span>
          <div className="mt-1 text-zinc-700">Get top matches in your inbox. Powered by Resend.
            {!status?.resend_configured && <span className="ml-2 text-amber-600 font-semibold">(Add RESEND_API_KEY in backend .env to enable)</span>}
          </div>
        </div>
        <button
          data-testid="send-digest-btn"
          onClick={async () => {
            try {
              const r = await client.post("/agent/send-digest", {});
              if (r.data.sent) toast.success("Digest sent ✓");
              else toast.error(r.data.reason || "Not sent");
            } catch { toast.error("Send failed"); }
          }}
          className="bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-semibold px-4 py-2 rounded-sm"
        >Send digest now</button>
      </div>

      {/* Status strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Stat label="Status" value={status?.is_running ? "RUNNING" : "IDLE"} testid="stat-status" highlight={status?.is_running} />
        <Stat label="Last fetched" value={status?.last_fetched ?? 0} testid="stat-fetched" />
        <Stat label="New jobs added" value={status?.last_added ?? 0} testid="stat-added" />
        <Stat label="Ready to apply" value={status?.pending_kits ?? 0} testid="stat-ready" highlight={(status?.pending_kits || 0) > 0} />
        <Stat label="Applied" value={status?.applied_kits ?? 0} testid="stat-applied" />
      </div>

      <div className="grid-card p-4 flex items-center gap-3 text-sm">
        <ClockCounterClockwise size={16} weight="bold" className="text-zinc-500" />
        <div className="flex-1">
          <span className="text-zinc-500">Last run:</span> <span className="font-mono">{status?.last_run ? new Date(status.last_run).toLocaleString() : "Never — click Run agent"}</span>
          <span className="text-zinc-500 ml-4">Next auto-run:</span> <span className="font-mono">{status?.next_run ? new Date(status.next_run).toLocaleString() : "In 24h"}</span>
        </div>
      </div>

      {/* Ready queue */}
      <div className="grid-card">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <div className="label-tag">1-Click apply queue</div>
            <h2 className="font-display text-xl font-bold tracking-tight">Ready to apply ({readyKits.length})</h2>
          </div>
          {readyKits.length > 0 && (
            <div className="text-xs text-zinc-500">Click each card → review → "Open job & Apply"</div>
          )}
        </div>
        {readyKits.length === 0 && (
          <div className="p-12 text-center">
            <Rocket size={32} weight="bold" className="text-zinc-300 mx-auto mb-3" />
            <div className="text-sm text-zinc-500">No kits ready yet. Click <strong>Run agent now</strong> above — first run fetches ~30-60s.</div>
          </div>
        )}
        <div className="divide-y divide-zinc-100">
          {readyKits.map((k) => (
            <div key={k.id} data-testid={`kit-${k.id}`} className="px-6 py-4 hover:bg-zinc-50 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <div className="match-ring rounded-full flex items-center justify-center shrink-0" style={{ width: 44, height: 44, "--pct": `${k.job?.match_overall || 0}%` }}>
                  <div className="bg-white rounded-full flex items-center justify-center" style={{ width: 36, height: 36 }}>
                    <span className="font-mono text-xs font-bold">{k.job?.match_overall || 0}</span>
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{k.job?.title}</div>
                  <div className="text-xs text-zinc-500 truncate">
                    {k.job?.company} • {k.job?.location} •
                    <span className="font-mono ml-1">{k.job?.source}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  data-testid={`kit-review-${k.id}`}
                  onClick={() => setActiveKit(k)}
                  className="text-xs font-semibold border border-zinc-300 px-3 py-2 rounded-sm hover:bg-zinc-50 inline-flex items-center gap-1.5"
                >
                  <Sparkle size={12} weight="bold" /> Review kit
                </button>
                <button
                  data-testid={`kit-skip-${k.id}`}
                  onClick={() => setKitStatus(k.id, "skipped")}
                  className="text-xs text-zinc-500 px-2 py-2 hover:text-red-600"
                >Skip</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Applied */}
      {appliedKits.length > 0 && (
        <div className="grid-card">
          <div className="px-6 py-4 border-b border-zinc-200">
            <div className="label-tag">History</div>
            <h2 className="font-display text-xl font-bold tracking-tight">Applied ({appliedKits.length})</h2>
          </div>
          <div className="divide-y divide-zinc-100">
            {appliedKits.map((k) => (
              <div key={k.id} className="px-6 py-3 flex items-center gap-3 text-sm">
                <CheckCircle size={16} weight="fill" className="text-emerald-600" />
                <span className="font-medium">{k.job?.title}</span>
                <span className="text-zinc-500">— {k.job?.company}</span>
                <span className="ml-auto font-mono text-xs text-zinc-400">{new Date(k.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeKit && <KitDrawer kit={activeKit} onClose={() => setActiveKit(null)} onApplied={() => setKitStatus(activeKit.id, "applied")} />}
    </div>
  );
}

function Stat({ label, value, testid, highlight }) {
  return (
    <div data-testid={testid} className={`grid-card p-4 ${highlight ? "!border-[#0033FF] !border-2" : ""}`}>
      <div className="label-tag">{label}</div>
      <div className="font-display text-2xl font-black mt-1 tracking-tighter">{value}</div>
    </div>
  );
}

function KitDrawer({ kit, onClose, onApplied }) {
  const copy = (text, label) => {
    navigator.clipboard.writeText(text || "");
    toast.success(`${label} copied to clipboard`);
  };
  const openAndCopy = () => {
    const everything = `${kit.cover_letter}\n\n— Tailored resume bullets —\n${(kit.tailored_resume?.bullets || []).join("\n• ")}`;
    navigator.clipboard.writeText(everything);
    toast.success("Full application copied — opening job page");
    if (kit.job?.url) window.open(kit.job.url, "_blank");
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-zinc-900/40" onClick={onClose} />
      <div className="w-full max-w-2xl bg-white h-full overflow-auto border-l border-zinc-200">
        <div className="sticky top-0 bg-white border-b border-zinc-200 px-6 py-4 flex items-center justify-between z-10">
          <div className="min-w-0">
            <div className="label-tag">Apply kit</div>
            <div className="font-display font-bold text-lg truncate">{kit.job?.title}</div>
            <div className="text-xs text-zinc-500 truncate">{kit.job?.company} • {kit.job?.source}</div>
          </div>
          <button data-testid="kit-close" onClick={onClose} className="p-2 hover:bg-zinc-100 rounded-sm"><X size={18} /></button>
        </div>

        <div className="p-6 space-y-5">
          {/* CTA */}
          <div className="bg-zinc-950 text-white p-5 rounded-sm">
            <div className="label-tag !text-zinc-400">1-click apply</div>
            <p className="text-sm mt-1 text-zinc-300">Click below — full application (cover letter + tailored bullets) copies to clipboard, job page opens in new tab. Paste & submit.</p>
            <div className="flex gap-2 mt-4">
              <button
                data-testid="kit-open-apply"
                onClick={openAndCopy}
                className="bg-[#0033FF] hover:bg-[#0028CC] text-white text-sm font-semibold px-4 py-2 rounded-sm inline-flex items-center gap-2"
              >
                <ArrowSquareOut size={14} weight="bold" /> Open job & copy application
              </button>
              <button
                data-testid="kit-mark-applied"
                onClick={onApplied}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-sm inline-flex items-center gap-2"
              >
                <CheckCircle size={14} weight="bold" /> Mark applied
              </button>
            </div>
          </div>

          {/* Cover letter */}
          <Section title="Cover Letter" onCopy={() => copy(kit.cover_letter, "Cover letter")} testid="kit-cover">
            <pre className="text-sm font-sans whitespace-pre-wrap leading-relaxed">{kit.cover_letter}</pre>
          </Section>

          {/* Tailored resume */}
          <Section title="Tailored Summary" onCopy={() => copy(kit.tailored_resume?.summary, "Summary")} testid="kit-summary">
            <p className="text-sm leading-relaxed">{kit.tailored_resume?.summary}</p>
          </Section>

          <Section title="Tailored Resume Bullets" onCopy={() => copy((kit.tailored_resume?.bullets || []).map(b => `• ${b}`).join("\n"), "Bullets")} testid="kit-bullets">
            <ul className="text-sm list-disc list-inside space-y-1">
              {(kit.tailored_resume?.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
            </ul>
          </Section>

          <Section title="Recruiter DM" onCopy={() => copy(kit.recruiter_message, "Recruiter DM")} testid="kit-recruiter">
            <pre className="text-sm font-sans whitespace-pre-wrap">{kit.recruiter_message}</pre>
          </Section>

          <Section title="LinkedIn Message" onCopy={() => copy(kit.linkedin_message, "LinkedIn message")} testid="kit-linkedin">
            <pre className="text-sm font-sans whitespace-pre-wrap">{kit.linkedin_message}</pre>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children, onCopy, testid }) {
  return (
    <div data-testid={testid} className="grid-card p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="label-tag">{title}</div>
        <button onClick={onCopy} className="text-xs inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900">
          <Copy size={12} weight="bold" /> Copy
        </button>
      </div>
      {children}
    </div>
  );
}
