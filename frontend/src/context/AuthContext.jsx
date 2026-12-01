import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setUnauthorizedHandler, tokenStore } from "@/lib/api";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);


function readSession() {
  try {
    const token = tokenStore.get();
    const user = JSON.parse(localStorage.getItem("vs_user"));
    if (!token || !user) return null;
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000 > Date.now() ? user : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readSession);

  const logout = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem("vs_user");
    setUser(null);
  }, []);

  const updateUser = useCallback((patch) => {
    setUser((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem("vs_user", JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const login = async (email, password) => {
    const data = await api.login(email, password);
    tokenStore.set(data.token);
    localStorage.setItem("vs_user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}