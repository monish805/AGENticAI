import { useEffect, useState } from "react";
import { profileApi } from "@/lib/api";
import { toast } from "sonner";

export default function Profile() {
  const [p, setP] = useState(null);

  useEffect(() => { profileApi.get().then(setP); }, []);

  const save = async () => {
    try {
      const updated = await profileApi.update({
        full_name: p.full_name, title: p.title, phone: p.phone,
        location: p.location, summary: p.summary, skills: p.skills,
        years_experience: p.years_experience,
      });
      setP(updated); toast.success("Profile saved");
    } catch { toast.error("Save failed"); }
  };

  if (!p) return <div>Loading…</div>;

  return (
    <div data-testid="profile-page" className="space-y-6 max-w-3xl">
      <div>
        <div className="label-tag">Account</div>
        <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Candidate Profile</h1>
      </div>

      <div className="grid-card p-6 space-y-4">
        <Field label="Full name" value={p.full_name} onChange={(v) => setP({ ...p, full_name: v })} testid="profile-name" />
        <Field label="Title" value={p.title} onChange={(v) => setP({ ...p, title: v })} testid="profile-title" />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Location" value={p.location} onChange={(v) => setP({ ...p, location: v })} testid="profile-location" />
          <Field label="Years of experience" type="number" value={p.years_experience} onChange={(v) => setP({ ...p, years_experience: Number(v) })} testid="profile-years" />
        </div>
        <Field label="Phone" value={p.phone || ""} onChange={(v) => setP({ ...p, phone: v })} testid="profile-phone" />
        <div>
          <label className="label-tag block mb-1">Summary</label>
          <textarea
            data-testid="profile-summary"
            value={p.summary || ""}
            onChange={(e) => setP({ ...p, summary: e.target.value })}
            rows={4}
            className="w-full border border-zinc-300 rounded-sm px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="label-tag block mb-1">Skills (comma separated)</label>
          <textarea
            data-testid="profile-skills"
            value={(p.skills || []).join(", ")}
            onChange={(e) => setP({ ...p, skills: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })}
            rows={3}
            className="w-full border border-zinc-300 rounded-sm px-3 py-2 text-sm"
          />
        </div>
        <button
          data-testid="profile-save"
          onClick={save}
          className="bg-[#0033FF] hover:bg-[#0028CC] text-white text-sm font-semibold px-5 py-2 rounded-sm"
        >Save profile</button>
      </div>

      <div className="grid-card p-6">
        <div className="label-tag">Projects</div>
        <h3 className="font-display text-xl font-bold mt-1">Featured projects</h3>
        <div className="mt-4 space-y-4">
          {(p.projects || []).map((pr, i) => (
            <div key={i} className="border-l-2 border-[#0033FF] pl-4">
              <div className="font-semibold text-sm">{pr.name}</div>
              <div className="text-sm text-zinc-700 mt-1 leading-relaxed">{pr.description}</div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {pr.tech?.map((t) => (
                  <span key={t} className="text-[11px] border border-zinc-200 px-2 py-0.5">{t}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, testid, type = "text" }) {
  return (
    <div>
      <label className="label-tag block mb-1">{label}</label>
      <input
        data-testid={testid} type={type} value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-zinc-300 rounded-sm px-3 py-2 text-sm"
      />
    </div>
  );
}
