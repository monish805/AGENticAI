import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import AppShell from "@/components/layout/AppShell";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";
import Dashboard from "@/pages/Dashboard";
import Jobs from "@/pages/Jobs";
import JobDetail from "@/pages/JobDetail";
import Resume from "@/pages/Resume";
import CoverLetter from "@/pages/CoverLetter";
import Interview from "@/pages/Interview";
import Applications from "@/pages/Applications";
import Agent from "@/pages/Agent";
import Profile from "@/pages/Profile";

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-zinc-500">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" richColors />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/app" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/app" element={<Protected><Dashboard /></Protected>} />
          <Route path="/app/jobs" element={<Protected><Jobs /></Protected>} />
          <Route path="/app/jobs/:id" element={<Protected><JobDetail /></Protected>} />
          <Route path="/app/resume" element={<Protected><Resume /></Protected>} />
          <Route path="/app/cover-letter" element={<Protected><CoverLetter /></Protected>} />
          <Route path="/app/interview" element={<Protected><Interview /></Protected>} />
          <Route path="/app/applications" element={<Protected><Applications /></Protected>} />
          <Route path="/app/agent" element={<Protected><Agent /></Protected>} />
          <Route path="/app/profile" element={<Protected><Profile /></Protected>} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
