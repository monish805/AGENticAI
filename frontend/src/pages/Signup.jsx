import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function Signup() {
  const { signup } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: "", password: "", full_name: "" });
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signup(form.email, form.password, form.full_name);
      toast.success("Account created");
      nav("/app");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Signup failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-8">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 grid-card p-8" data-testid="signup-form">
        <div>
          <div className="label-tag">Get started</div>
          <h2 className="font-display text-3xl font-black tracking-tighter mt-1">Create account</h2>
        </div>
        <input
          data-testid="signup-name" required placeholder="Full name"
          value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          className="w-full border border-zinc-300 rounded-sm px-3 py-2.5 text-sm"
        />
        <input
          data-testid="signup-email" required type="email" placeholder="Email"
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="w-full border border-zinc-300 rounded-sm px-3 py-2.5 text-sm"
        />
        <input
          data-testid="signup-password" required type="password" placeholder="Password"
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="w-full border border-zinc-300 rounded-sm px-3 py-2.5 text-sm"
        />
        <button
          data-testid="signup-submit" disabled={loading}
          className="w-full bg-[#0033FF] hover:bg-[#0028CC] text-white font-semibold text-sm py-3 rounded-sm"
        >{loading ? "Creating..." : "Create account →"}</button>
        <div className="text-sm text-zinc-500 text-center">
          Already have one? <Link data-testid="login-link" to="/login" className="font-semibold underline">Sign in</Link>
        </div>
      </form>
    </div>
  );
}
