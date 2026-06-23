"use client";

// Active-company context. Lets a manager pick one company and view that company's
// products, training modules, campaigns and dealers in isolation. Persisted to
// localStorage so the selection survives reloads.

import { createContext, useContext, useState, useEffect, useCallback } from "react";

export type ActiveCompany = { id: string; name: string } | null;

type CompanyContextValue = {
  company: ActiveCompany;
  setCompany: (c: ActiveCompany) => void;
  ready: boolean; // localStorage has been read
};

const CompanyContext = createContext<CompanyContextValue | undefined>(undefined);
const STORAGE_KEY = "dealerguru.activeCompany";

export function CompanyProvider({ children }: { children: React.ReactNode }) {
  const [company, setCompanyState] = useState<ActiveCompany>(null);
  const [ready, setReady] = useState(false);

  // Hydrate from localStorage on mount. setState-in-effect is the SSR-safe pattern
  // here: a lazy useState initializer can't read localStorage during server render
  // without causing a hydration mismatch, so we start null and load on the client.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setCompanyState(JSON.parse(raw));
    } catch {
      // ignore malformed storage
    }
    setReady(true);
  }, []);

  const setCompany = useCallback((c: ActiveCompany) => {
    setCompanyState(c);
    try {
      if (c) localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <CompanyContext.Provider value={{ company, setCompany, ready }}>
      {children}
    </CompanyContext.Provider>
  );
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error("useCompany must be used within a CompanyProvider");
  return ctx;
}
