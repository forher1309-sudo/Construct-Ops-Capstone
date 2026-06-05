import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Role = "owner" | "supervisor";
export type AuthUser = { email: string; name: string; role: Role };

// Credentials can be provided via environment variables for local testing.
// Example variables are in .env.example
const USERS: Record<string, { password: string; user: AuthUser }> = (() => {
  const ownerPass = import.meta.env.VITE_DEV_OWNER_PASSWORD || "";
  const superPass = import.meta.env.VITE_DEV_SUPERVISOR_PASSWORD || "";

  return {
    "owner@constructops.com": {
      password: ownerPass,
      user: { email: "owner@constructops.com", name: "Owner", role: "owner" },
    },
    "supervisor@constructops.com": {
      password: superPass,
      user: { email: "supervisor@constructops.com", name: "Supervisor", role: "supervisor" },
    },
  };
})();

type AuthCtx = {
  user: AuthUser | null;
  login: (email: string, password: string) => AuthUser | null;
  logout: () => void;
};

const Ctx = createContext<AuthCtx | null>(null);
const STORAGE_KEY = "constructops.user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try { setUser(JSON.parse(raw)); } catch { /* ignore */ }
    }
  }, []);

  const login = (email: string, password: string) => {
    const entry = USERS[email.toLowerCase().trim()];
    if (!entry || entry.password !== password) return null;
    setUser(entry.user);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entry.user));
    return entry.user;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return <Ctx.Provider value={{ user, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
