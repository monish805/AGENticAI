import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Cpu, Rocket } from "@phosphor-icons/react";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("candidate@careerpilot.ai");
  const [password, setPassword] = useState("CareerPilot2026!");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Welcome back");
      nav("/app");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex bg-[#FAFAFA]">
      {/* Left brand panel */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-zinc-950 text-white p-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#0033FF] flex items-center justify-center rounded-sm">
            <Cpu size={22} weight="bold" />
          </div>
          <div className="font-display font-black text-xl tracking-tight">CareerPilot AI</div>
        </div>
        <div>
          <div className="label-tag !text-zinc-400">AI Job Search Agent</div>
          <h1 className="font-display text-5xl xl:text-6xl font-black tracking-tighter mt-3 leading-[0.95]">
            Land your next<br/>.NET role.<br/>
            <span className="text-[#0033FF]">Faster.</span>
          </h1>
          <p className="text-zinc-400 mt-5 max-w-md leading-relaxed">
            Curated jobs across LinkedIn, Naukri, Indeed and Wellfound. AI-powered match scoring, resume tailoring, cover letters and mock interviews — built for ASP.NET Core full stack developers.
          </p>
          <div className="grid grid-cols-3 gap-3 mt-10 max-w-md">
            {["12+ Live Roles", "AI Match %", "Mock Interviews"].map((s) => (
              <div key={s} className="border border-zinc-800 p-4">
                <Rocket size={16} weight="bold" className="text-[#0033FF]" />
                <div className="text-xs mt-2 font-semibold">{s}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="text-xs text-zinc-500 font-mono">© 2026 CareerPilot</div>
      </div>

      {/* Right form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <form onSubmit={onSubmit} className="w-full max-w-sm space-y-6" data-testid="login-form">
          <div>
            <div className="label-tag">Sign in</div>
            <h2 className="font-display text-3xl font-black tracking-tighter mt-1">Welcome back</h2>
            <p className="text-sm text-zinc-500 mt-1">Pre-filled with the demo .NET candidate profile.</p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="label-tag block mb-1">Email</label>
              <input
                data-testid="login-email"
                type="email" required
                value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-zinc-300 rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-[#0033FF]"
              />
            </div>
            <div>
              <label className="label-tag block mb-1">Password</label>
              <input
                data-testid="login-password"
                type="password" required
                value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-zinc-300 rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-[#0033FF]"
              />
            </div>
          </div>
          <button
            data-testid="login-submit"
            disabled={loading}
            className="w-full bg-[#0033FF] hover:bg-[#0028CC] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-sm transition-colors"
          >
            {loading ? "Signing in..." : "Sign in →"}
          </button>
          <div className="text-sm text-zinc-500 text-center">
            New here? <Link data-testid="signup-link" to="/signup" className="font-semibold text-zinc-950 underline">Create account</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
