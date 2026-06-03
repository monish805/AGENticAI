import { useEffect, useState } from "react";
import { dashApi, jobsApi } from "@/lib/api";
import { Link } from "react-router-dom";
import { ArrowUpRight, TrendUp, Target, FileMagnifyingGlass, Briefcase } from "@phosphor-icons/react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from "recharts";

const STAGES = ["Saved", "Applied", "Interview", "Rejected", "Offer"];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [topJobs, setTopJobs] = useState([]);

  useEffect(() => {
    dashApi.stats().then(setStats);
    jobsApi.list().then((j) => setTopJobs([...j].sort((a, b) => b.match_overall - a.match_overall).slice(0, 5)));
  }, []);

  const funnel = STAGES.map((s) => ({ stage: s, count: stats?.by_status?.[s] || 0 }));

  return (
    <div data-testid="dashboard-page" className="space-y-6">
      <div>
        <div className="label-tag">Mission Control</div>
        <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Dashboard</h1>
      </div>

      {/* North star metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Metric label="Active Applications" value={stats?.total_applications ?? 0} icon={Briefcase} testid="metric-apps" />
        <Metric label="Interview Rate" value={`${stats?.interview_rate ?? 0}%`} icon={TrendUp} testid="metric-interview" />
        <Metric label="Offer Rate" value={`${stats?.offer_rate ?? 0}%`} icon={Target} testid="metric-offer" />
        <Metric label="Latest ATS Score" value={stats?.latest_ats_score ?? "—"} icon={FileMagnifyingGlass} testid="metric-ats" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Funnel */}
        <div className="grid-card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="label-tag">Pipeline</div>
              <h2 className="font-display text-xl font-bold tracking-tight">Application funnel</h2>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={funnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" />
                <XAxis dataKey="stage" tick={{ fill: "#71717A", fontSize: 12 }} />
                <YAxis tick={{ fill: "#71717A", fontSize: 12 }} allowDecimals={false} />
                <Tooltip cursor={{ fill: "#F4F4F5" }} />
                <Bar dataKey="count" fill="#0033FF" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Stage breakdown */}
        <div className="grid-card p-6">
          <div className="label-tag">Stage breakdown</div>
          <h2 className="font-display text-xl font-bold tracking-tight">By status</h2>
          <div className="mt-4 space-y-3">
            {STAGES.map((s) => (
              <div key={s} className="flex items-center justify-between border-b border-zinc-100 pb-2">
                <span className="text-sm font-medium">{s}</span>
                <span className="font-mono text-sm font-bold">{stats?.by_status?.[s] || 0}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top matches */}
      <div className="grid-card">
        <div className="p-6 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <div className="label-tag">AI ranked</div>
            <h2 className="font-display text-xl font-bold tracking-tight">Top job matches</h2>
          </div>
          <Link data-testid="see-all-jobs" to="/app/jobs" className="text-sm font-semibold text-[#0033FF] inline-flex items-center gap-1">
            View all <ArrowUpRight size={14} weight="bold" />
          </Link>
        </div>
        <div className="divide-y divide-zinc-100">
          {topJobs.map((j) => (
            <Link
              key={j.id} to={`/app/jobs/${j.id}`} data-testid={`top-job-${j.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-zinc-50 transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0">
                <MatchRing pct={j.match_overall} />
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{j.title}</div>
                  <div className="text-xs text-zinc-500 truncate">{j.company} • {j.location} • {j.source}</div>
                </div>
              </div>
              <div className="text-xs font-mono font-bold text-zinc-700">{j.salary}</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, icon: Icon, testid }) {
  return (
    <div data-testid={testid} className="grid-card p-5">
      <div className="flex items-start justify-between">
        <div className="label-tag">{label}</div>
        <Icon size={18} weight="bold" className="text-zinc-400" />
      </div>
      <div className="font-display text-4xl font-black tracking-tighter mt-3">{value}</div>
    </div>
  );
}

export function MatchRing({ pct, size = 44 }) {
  return (
    <div
      className="match-ring rounded-full flex items-center justify-center shrink-0"
      style={{ width: size, height: size, "--pct": `${pct}%` }}
    >
      <div className="bg-white rounded-full flex items-center justify-center" style={{ width: size - 8, height: size - 8 }}>
        <span className="font-mono text-xs font-bold">{pct}</span>
      </div>
    </div>
  );
}
