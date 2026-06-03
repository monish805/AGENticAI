import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem("cp_token");
    if (!t) { setLoading(false); return; }
    authApi.me().then((u) => setUser(u)).catch(() => localStorage.removeItem("cp_token")).finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const res = await authApi.login({ email, password });
    localStorage.setItem("cp_token", res.access_token);
    setUser(res.user);
    return res.user;
  };

  const signup = async (email, password, full_name) => {
    const res = await authApi.signup({ email, password, full_name });
    localStorage.setItem("cp_token", res.access_token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem("cp_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, signup, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
