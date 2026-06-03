import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import client, { aiApi, jobsApi } from "@/lib/api";
import { toast } from "sonner";
import { Sparkle, Warning, Lightning, UploadSimple, FilePdf, CheckCircle } from "@phosphor-icons/react";

export default function Resume() {
  const [params] = useSearchParams();
  const jobId = params.get("job");
  const [text, setText] = useState("");
  const [analysis, setAnalysis] = useState(null);
  const [tailored, setTailored] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tailoring, setTailoring] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [job, setJob] = useState(null);
  const [resumeMeta, setResumeMeta] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    client.get("/resume/current").then((r) => {
      if (r.data?.resume_text) {
        setText(r.data.resume_text);
        setResumeMeta({ filename: r.data.filename, id: r.data.id });
      }
    });
  }, []);

  useEffect(() => { if (jobId) jobsApi.get(jobId).then(setJob); }, [jobId]);

  const onUpload = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", f);
    try {
      const r = await client.post("/resume/upload", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setText(r.data.preview ? "" : ""); // will reload from current
      const refreshed = await client.get("/resume/current");
      setText(refreshed.data.resume_text || "");
      setResumeMeta({ filename: refreshed.data.filename, id: refreshed.data.id });
      toast.success(`Parsed ${r.data.chars} characters from PDF`);
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const analyze = async () => {
    if (!text.trim()) { toast.error("Upload or paste a resume first"); return; }
    setLoading(true);
    try {
      const r = await aiApi.analyzeResume({ resume_text: text });
      setAnalysis(r);
      toast.success("Resume analyzed");
    } catch { toast.error("Analysis failed"); }
    finally { setLoading(false); }
  };

  const tailor = async () => {
    if (!jobId) { toast.error("Open from a job page to tailor"); return; }
    setTailoring(true);
    try {
      const r = await aiApi.tailorResume({ resume_text: text, job_id: jobId });
      setTailored(r);
      toast.success("Tailored resume ready");
    } catch { toast.error("Tailoring failed"); }
    finally { setTailoring(false); }
  };

  return (
    <div data-testid="resume-page" className="space-y-6">
      <div>
        <div className="label-tag">Resume Intelligence</div>
        <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Resume Studio</h1>
        <p className="text-sm text-zinc-500 mt-1">Upload your PDF or paste resume text. AI scans for ATS issues, missing keywords, and skill gaps tailored to .NET roles. The AI Agent uses this same resume to build apply kits.</p>
        {job && <div className="text-xs mt-2 inline-flex items-center gap-2 bg-zinc-100 px-3 py-1 rounded-sm">Tailoring for: <strong>{job.title}</strong> @ {job.company}</div>}
      </div>

      <div className="grid-card p-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          {resumeMeta?.filename ? (
            <>
              <FilePdf size={28} weight="bold" className="text-[#0033FF]" />
              <div>
                <div className="font-semibold text-sm">{resumeMeta.filename}</div>
                <div className="text-xs text-zinc-500 inline-flex items-center gap-1"><CheckCircle size={12} weight="bold" className="text-emerald-600" /> Active resume — AI Agent will use this</div>
              </div>
            </>
          ) : (
            <>
              <FilePdf size={28} weight="bold" className="text-zinc-300" />
              <div>
                <div className="font-semibold text-sm">No PDF uploaded yet</div>
                <div className="text-xs text-zinc-500">Upload your resume PDF for accurate AI tailoring.</div>
              </div>
            </>
          )}
        </div>
        <div>
          <input ref={fileRef} type="file" accept="application/pdf" onChange={onUpload} className="hidden" data-testid="resume-file" />
          <button
            data-testid="resume-upload-btn"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 bg-[#0033FF] hover:bg-[#0028CC] disabled:opacity-60 text-white font-semibold text-sm px-4 py-2 rounded-sm"
          >
            <UploadSimple size={14} weight="bold" /> {uploading ? "Parsing PDF…" : "Upload PDF"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="grid-card p-6">
          <div className="label-tag">Your resume text</div>
          <textarea
            data-testid="resume-text"
            value={text} onChange={(e) => setText(e.target.value)}
            rows={18}
            placeholder="Upload a PDF above, or paste your resume text here…"
            className="w-full mt-2 font-mono text-xs border border-zinc-200 rounded-sm p-3 focus:outline-none focus:border-[#0033FF]"
          />
          <div className="flex gap-2 mt-3">
            <button
              data-testid="analyze-btn"
              onClick={analyze} disabled={loading}
              className="bg-[#0033FF] hover:bg-[#0028CC] disabled:opacity-60 text-white font-semibold text-sm py-2 px-4 rounded-sm inline-flex items-center gap-2"
            >
              <Sparkle size={14} weight="bold" /> {loading ? "Analyzing…" : "Analyze with AI"}
            </button>
            <button
              data-testid="tailor-btn"
              onClick={tailor} disabled={tailoring || !jobId}
              className="bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 text-white font-semibold text-sm py-2 px-4 rounded-sm inline-flex items-center gap-2"
            >
              <Lightning size={14} weight="bold" /> {tailoring ? "Tailoring…" : "Tailor for job"}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {analysis && (
            <div data-testid="analysis-card" className="grid-card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="label-tag">ATS Score</div>
                  <h3 className="font-display text-xl font-bold">Resume health</h3>
                </div>
                <div className="font-display text-5xl font-black tracking-tighter">{analysis.ats_score}</div>
              </div>
              <Block title="Missing Keywords" items={analysis.missing_keywords} accent="bg-[#0033FF] text-white" />
              <Block title="ATS Issues" items={analysis.ats_issues} icon={Warning} />
              <Block title="Skill Gaps" items={analysis.skill_gaps} />
              <Block title="Improvements" items={analysis.improvements} />
            </div>
          )}
          {tailored && (
            <div data-testid="tailored-card" className="grid-card p-6">
              <div className="label-tag">Tailored draft</div>
              <h3 className="font-display text-xl font-bold mt-1">Tailored summary</h3>
              <p className="text-sm text-zinc-700 mt-2 leading-relaxed">{tailored.summary}</p>
              <div className="label-tag mt-4">Tailored bullets</div>
              <ul className="list-disc list-inside text-sm space-y-1 mt-1 text-zinc-700">
                {tailored.bullets?.map((b, i) => <li key={i}>{b}</li>)}
              </ul>
              <div className="label-tag mt-4">Keywords added</div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {tailored.keywords_added?.map((k) => (
                  <span key={k} className="text-[11px] bg-zinc-950 text-white px-2 py-0.5">{k}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Block({ title, items, accent, icon: Icon }) {
  if (!items?.length) return null;
  return (
    <div className="mt-4 pt-4 border-t border-zinc-100">
      <div className="label-tag flex items-center gap-1">{Icon && <Icon size={12} weight="bold" />} {title}</div>
      <div className="flex flex-wrap gap-1.5 mt-2">
        {items.map((it, i) => (
          <span key={i} className={`text-[11px] px-2 py-0.5 ${accent || "border border-zinc-200"}`}>{it}</span>
        ))}
      </div>
    </div>
  );
}
