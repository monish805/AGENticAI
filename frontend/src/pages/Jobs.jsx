import { useEffect, useState } from "react";
import { jobsApi } from "@/lib/api";
import { Link } from "react-router-dom";
import { MagnifyingGlass, MapPin, Buildings } from "@phosphor-icons/react";
import { MatchRing } from "@/pages/Dashboard";

const LOCATIONS = ["All", "Remote", "Bengaluru", "Hyderabad", "Pune", "Noida", "Gurugram", "Chennai", "Mumbai"];
const SOURCES = ["All", "LinkedIn", "Naukri", "Indeed", "Glassdoor", "Wellfound", "Monster", "ZipRecruiter"];

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [filters, setFilters] = useState({ q: "", location: "All", source: "All", remote: false });
  const [loading, setLoading] = useState(true);

  const load = () => {
    const params = {};
    if (filters.q) params.q = filters.q;
    if (filters.location !== "All") params.location = filters.location;
    if (filters.source !== "All") params.source = filters.source;
    if (filters.remote) params.remote = true;
    setLoading(true);
    jobsApi.list(params).then((d) => setJobs(d)).finally(() => setLoading(false));
  };

  useEffect(load, [filters]);

  return (
    <div data-testid="jobs-page" className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="label-tag">Discovery</div>
          <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Jobs feed</h1>
          <p className="text-sm text-zinc-500 mt-1">Curated for .NET Full Stack — LinkedIn, Naukri, Indeed, Wellfound & more.</p>
        </div>
        <div className="text-right">
          <div className="label-tag">Matches</div>
          <div className="font-display text-3xl font-black tracking-tighter">{jobs.length}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <MagnifyingGlass size={16} className="absolute left-3 top-3 text-zinc-400" />
          <input
            data-testid="jobs-search"
            placeholder="Search role, company, or skill…"
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            className="w-full border border-zinc-300 rounded-sm pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          data-testid="filter-location"
          value={filters.location}
          onChange={(e) => setFilters({ ...filters, location: e.target.value })}
          className="md:col-span-3 border border-zinc-300 rounded-sm px-3 py-2 text-sm bg-white"
        >
          {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
        </select>
        <select
          data-testid="filter-source"
          value={filters.source}
          onChange={(e) => setFilters({ ...filters, source: e.target.value })}
          className="md:col-span-3 border border-zinc-300 rounded-sm px-3 py-2 text-sm bg-white"
        >
          {SOURCES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="md:col-span-1 flex items-center justify-center gap-2 border border-zinc-300 rounded-sm text-sm cursor-pointer">
          <input
            data-testid="filter-remote"
            type="checkbox" checked={filters.remote}
            onChange={(e) => setFilters({ ...filters, remote: e.target.checked })}
          />
          Remote
        </label>
      </div>

      {/* Results */}
      <div className="space-y-3">
        {loading && <div className="text-sm text-zinc-500">Loading…</div>}
        {!loading && jobs.length === 0 && <div className="text-sm text-zinc-500">No jobs match those filters.</div>}
        {jobs.map((j) => (
          <Link
            key={j.id} to={`/app/jobs/${j.id}`}
            data-testid={`job-card-${j.id}`}
            className="grid-card p-5 flex items-center gap-5"
          >
            <MatchRing pct={j.match_overall} size={52} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <div className="font-display font-bold text-base tracking-tight">{j.title}</div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider bg-zinc-100 text-zinc-700 px-2 py-0.5">{j.source}</span>
                {j.remote && <span className="font-mono text-[10px] font-bold uppercase tracking-wider bg-[#0033FF] text-white px-2 py-0.5">Remote</span>}
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1"><Buildings size={12} weight="bold" />{j.company}</span>
                <span className="inline-flex items-center gap-1"><MapPin size={12} weight="bold" />{j.location}</span>
                <span>•</span><span>{j.experience}</span>
                <span>•</span><span className="font-mono">{j.salary}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {j.skills.slice(0, 6).map((s) => (
                  <span key={s} className="text-[11px] border border-zinc-200 px-2 py-0.5 font-medium">{s}</span>
                ))}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="label-tag">ATS</div>
              <div className="font-mono font-bold text-lg">{j.ats_score}</div>
              <div className="label-tag mt-1">{j.posted}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
