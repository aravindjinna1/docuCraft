"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiAuthMe } from "@/lib/auth";

export interface AuthUser {
  userId: string;
  email?: string;
}

interface AuthContextValue {
  loading: boolean;
  loggedIn: boolean;
  user: AuthUser | null;
  refreshAuth: () => Promise<void>;
  setLoggedOut: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  loading: true,
  loggedIn: false,
  user: null,
  refreshAuth: async () => {},
  setLoggedOut: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const me = await apiAuthMe();
      if (me.loggedIn) {
        setLoggedIn(true);
        setUser(me.user);
      } else {
        setLoggedIn(false);
        setUser(null);
      }
    } catch {
      setLoggedIn(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const setLoggedOut = useCallback(() => {
    setLoggedIn(false);
    setUser(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  return (
    <AuthContext.Provider
      value={{ loading, loggedIn, user, refreshAuth, setLoggedOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
