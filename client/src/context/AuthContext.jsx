import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { authApi } from "../services/auth.api";
import { setUnauthorizedHandler } from "../services/api";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    authApi
      .me()
      .then((d) => alive && setUser(d.user))
      .catch(() => alive && setUser(null))
      .finally(() => alive && setLoading(false));
    setUnauthorizedHandler(() => setUser(null)); // any 401 sends the user back to login
    return () => {
      alive = false;
    };
  }, []);

  const login = useCallback(async (body) => {
    const d = await authApi.login(body);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (body) => {
    const d = await authApi.register(body);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* the cookie may already be gone; log out locally regardless */
    }
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
