import { useEffect, useState } from "react";
import { appsApi } from "@/lib/api";
import { Link } from "react-router-dom";
import { Trash } from "@phosphor-icons/react";
import { toast } from "sonner";

const STAGES = ["Saved", "Applied", "Interview", "Rejected", "Offer"];

export default function Applications() {
  const [apps, setApps] = useState([]);

  const load = () => appsApi.list().then(setApps);
  useEffect(() => { load(); }, []);

  const update = async (id, status) => {
    try { await appsApi.update(id, { status }); toast.success(`Moved to ${status}`); load(); }
    catch { toast.error("Update failed"); }
  };

  const remove = async (id) => {
    await appsApi.remove(id); toast.success("Removed"); load();
  };

  return (
    <div data-testid="applications-page" className="space-y-6">
      <div>
        <div className="label-tag">Pipeline</div>
        <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Application Tracker</h1>
        <p className="text-sm text-zinc-500 mt-1">Kanban-style stages from saved to offer.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {STAGES.map((s) => {
          const stageApps = apps.filter((a) => a.status === s);
          return (
            <div key={s} data-testid={`column-${s.toLowerCase()}`} className="bg-zinc-100 rounded-sm p-3 min-h-[400px]">
              <div className="flex items-center justify-between mb-3">
                <div className="label-tag">{s}</div>
                <span className="font-mono text-xs font-bold">{stageApps.length}</span>
              </div>
              <div className="space-y-2">
                {stageApps.map((a) => (
                  <div key={a.id} className="bg-white p-3 border border-zinc-200 rounded-sm">
                    <Link to={`/app/jobs/${a.job_id}`} className="font-semibold text-sm hover:underline">{a.job?.title || "Job"}</Link>
                    <div className="text-xs text-zinc-500 mt-0.5">{a.job?.company} • {a.job?.location}</div>
                    <div className="flex items-center justify-between mt-2">
                      <select
                        data-testid={`status-select-${a.id}`}
                        value={a.status}
                        onChange={(e) => update(a.id, e.target.value)}
                        className="text-xs border border-zinc-200 rounded-sm px-1.5 py-1 bg-white"
                      >
                        {STAGES.map((st) => <option key={st}>{st}</option>)}
                      </select>
                      <button data-testid={`delete-app-${a.id}`} onClick={() => remove(a.id)} className="text-zinc-400 hover:text-red-600">
                        <Trash size={14} weight="bold" />
                      </button>
                    </div>
                  </div>
                ))}
                {stageApps.length === 0 && <div className="text-xs text-zinc-400 text-center mt-8">Empty</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
