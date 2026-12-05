import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const apply = (u) => setUser(u && u.role ? u : null);

  useEffect(() => {
    api("/auth/me").then(apply).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  // any request that comes back 401 means the session ended
  useEffect(() => {
    const expired = () => setUser(null);
    window.addEventListener("auth:expired", expired);
    return () => window.removeEventListener("auth:expired", expired);
  }, []);

  const login = useCallback(async (username, password) => {
    const u = await api("/auth/login", { method: "POST", body: { username, password } });
    apply(u);
    return u;
  }, []);

  const register = useCallback(async (data) => {
    const u = await api("/auth/register", { method: "POST", body: data });
    apply(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST", body: {} });
    } finally {
      setUser(null);
    }
  }, []);

  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>;
}
