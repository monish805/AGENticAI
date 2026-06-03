import { useState } from "react";
import { aiApi } from "@/lib/api";
import { toast } from "sonner";
import { PaperPlaneTilt, Books, ChatsCircle } from "@phosphor-icons/react";

const CATEGORIES = [
  "ASP.NET Core", "C#", "React", "SQL", "Microservices",
  "System Design", "Behavioral", "HR",
];

export default function Interview() {
  const [tab, setTab] = useState("study");
  const [category, setCategory] = useState("ASP.NET Core");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);

  // mock chat
  const [history, setHistory] = useState([]);
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [mockCat, setMockCat] = useState("ASP.NET Core");

  const loadQuestions = async (cat) => {
    setCategory(cat);
    setLoading(true);
    try {
      const r = await aiApi.interviewQs({ category: cat, count: 8 });
      setQuestions(Array.isArray(r) ? r : []);
    } catch { toast.error("Failed to load questions"); }
    finally { setLoading(false); }
  };

  const send = async () => {
    if (!msg.trim()) return;
    const userMsg = { role: "user", content: msg };
    const next = [...history, userMsg];
    setHistory(next); setMsg(""); setSending(true);
    try {
      const r = await aiApi.mockInterview({ category: mockCat, history: next, message: msg });
      setHistory([...next, { role: "interviewer", content: r.reply }]);
    } catch { toast.error("Reply failed"); }
    finally { setSending(false); }
  };

  return (
    <div data-testid="interview-page" className="space-y-6">
      <div>
        <div className="label-tag">Prep</div>
        <h1 className="font-display text-4xl font-black tracking-tighter mt-1">Interview Lab</h1>
        <p className="text-sm text-zinc-500 mt-1">AI-generated questions and mock interviews for .NET full stack roles.</p>
      </div>

      <div className="flex gap-2">
        <button
          data-testid="tab-study"
          onClick={() => setTab("study")}
          className={`px-4 py-2 rounded-sm text-sm font-semibold inline-flex items-center gap-2 ${tab === "study" ? "bg-zinc-950 text-white" : "bg-white border border-zinc-300"}`}
        ><Books size={14} weight="bold" /> Study questions</button>
        <button
          data-testid="tab-mock"
          onClick={() => setTab("mock")}
          className={`px-4 py-2 rounded-sm text-sm font-semibold inline-flex items-center gap-2 ${tab === "mock" ? "bg-zinc-950 text-white" : "bg-white border border-zinc-300"}`}
        ><ChatsCircle size={14} weight="bold" /> Mock interview</button>
      </div>

      {tab === "study" && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="grid-card p-4">
            <div className="label-tag mb-2">Topics</div>
            <div className="space-y-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  data-testid={`cat-${c.replace(/\s+/g, "-").toLowerCase()}`}
                  onClick={() => loadQuestions(c)}
                  className={`block w-full text-left px-3 py-2 text-sm rounded-sm transition-colors ${
                    category === c && questions.length ? "bg-zinc-950 text-white" : "hover:bg-zinc-100"
                  }`}
                >{c}</button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            {questions.length === 0 && !loading && (
              <div className="grid-card p-8 text-center text-sm text-zinc-500">
                Pick a topic on the left and AI will generate 8 questions tailored for mid-level .NET candidates.
              </div>
            )}
            {loading && <div className="text-sm text-zinc-500">Generating questions…</div>}
            {questions.map((q, i) => (
              <details key={i} data-testid={`q-item-${i}`} className="grid-card p-4 group">
                <summary className="cursor-pointer flex items-start gap-3">
                  <span className="font-mono text-xs font-bold text-[#0033FF] mt-1">Q{(i + 1).toString().padStart(2, "0")}</span>
                  <div className="flex-1">
                    <div className="font-semibold text-sm">{q.question}</div>
                    <div className="label-tag mt-1">{q.difficulty}</div>
                  </div>
                </summary>
                <div className="mt-3 pl-10 text-sm text-zinc-700 leading-relaxed border-l-2 border-[#0033FF] ml-2 pl-4">
                  {q.ideal_answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}

      {tab === "mock" && (
        <div className="grid-card flex flex-col h-[600px]">
          <div className="p-4 border-b border-zinc-200 flex items-center gap-3">
            <span className="label-tag">Interviewer for</span>
            <select
              data-testid="mock-category"
              value={mockCat}
              onChange={(e) => { setMockCat(e.target.value); setHistory([]); }}
              className="border border-zinc-300 rounded-sm px-2 py-1 text-sm bg-white"
            >
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex-1 overflow-auto p-6 space-y-4">
            {history.length === 0 && <div className="text-sm text-zinc-500">Send a "Hi, ready" to begin your mock interview.</div>}
            {history.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[75%] px-4 py-3 rounded-sm text-sm leading-relaxed ${
                  m.role === "user" ? "bg-[#0033FF] text-white" : "bg-zinc-100 text-zinc-900"
                }`}>
                  {m.content}
                </div>
              </div>
            ))}
            {sending && <div className="text-xs text-zinc-500">Interviewer is typing…</div>}
          </div>
          <div className="p-4 border-t border-zinc-200 flex gap-2">
            <input
              data-testid="mock-input"
              value={msg}
              onChange={(e) => setMsg(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Type your response…"
              className="flex-1 border border-zinc-300 rounded-sm px-3 py-2 text-sm"
            />
            <button
              data-testid="mock-send"
              onClick={send} disabled={sending}
              className="bg-[#0033FF] hover:bg-[#0028CC] disabled:opacity-60 text-white p-2 px-4 rounded-sm inline-flex items-center gap-2"
            >
              <PaperPlaneTilt size={14} weight="bold" /> Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
