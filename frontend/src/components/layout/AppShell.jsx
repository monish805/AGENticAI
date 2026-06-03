import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  SquaresFour, Briefcase, FileText, EnvelopeSimple, ChatsCircle,
  ListChecks, UserCircle, SignOut, Cpu, Robot,
} from "@phosphor-icons/react";

const NAV = [
  { to: "/app", label: "Dashboard", icon: SquaresFour, testid: "nav-dashboard", end: true },
  { to: "/app/agent", label: "AI Agent", icon: Robot, testid: "nav-agent", badge: "AUTO" },
  { to: "/app/jobs", label: "Jobs", icon: Briefcase, testid: "nav-jobs" },
  { to: "/app/resume", label: "Resume", icon: FileText, testid: "nav-resume" },
  { to: "/app/cover-letter", label: "Cover Letter", icon: EnvelopeSimple, testid: "nav-cover-letter" },
  { to: "/app/interview", label: "Interview Prep", icon: ChatsCircle, testid: "nav-interview" },
  { to: "/app/applications", label: "Tracker", icon: ListChecks, testid: "nav-applications" },
  { to: "/app/profile", label: "Profile", icon: UserCircle, testid: "nav-profile" },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  return (
    <div className="min-h-screen flex bg-[#FAFAFA] font-sans">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r border-zinc-200 bg-white flex flex-col">
        <div className="h-16 px-5 flex items-center gap-2 border-b border-zinc-200">
          <div className="w-8 h-8 bg-[#0033FF] flex items-center justify-center rounded-sm">
            <Cpu weight="bold" className="text-white" size={18} />
          </div>
          <div>
            <div className="font-display font-black text-base leading-none tracking-tight">CareerPilot</div>
            <div className="label-tag mt-1">AI Agent</div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              data-testid={n.testid}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-sm text-sm transition-all ${
                  isActive
                    ? "bg-zinc-950 text-white font-semibold"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`
              }
            >
              <n.icon size={18} weight="bold" />
              <span className="flex-1">{n.label}</span>
              {n.badge && <span className="text-[9px] font-mono font-bold bg-[#0033FF] text-white px-1.5 py-0.5">{n.badge}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-zinc-200">
          <button
            data-testid="logout-btn"
            onClick={() => { logout(); nav("/login"); }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-sm text-sm text-zinc-700 hover:bg-zinc-100"
          >
            <SignOut size={18} weight="bold" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-zinc-200 bg-white px-8 flex items-center justify-between">
          <div>
            <div className="label-tag">Logged in as</div>
            <div className="font-semibold text-sm">{user?.profile?.full_name || user?.email}</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="label-tag">Target Role</div>
              <div className="text-sm font-semibold">{user?.profile?.title}</div>
            </div>
            <div className="w-10 h-10 rounded-sm bg-zinc-950 text-white flex items-center justify-center font-bold">
              {(user?.profile?.full_name || "U").charAt(0)}
            </div>
          </div>
        </header>
        <div className="flex-1 p-8 overflow-auto">{children}</div>
      </main>
    </div>
  );
}
