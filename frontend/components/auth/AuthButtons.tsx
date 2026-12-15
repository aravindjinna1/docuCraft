"use client";

import Link from "next/link";
import { LogIn, UserPlus, LogOut } from "lucide-react";
import { clearStoredToken, getAuthHeaders } from "@/lib/auth";
import { useAuth } from "@/components/auth/AuthContext";

const BASE = "";

export function AuthButtons() {
  const { loading, loggedIn, setLoggedOut } = useAuth();

  if (loading) {
    return <div className="h-9 w-36 rounded-xl skeleton" />;
  }

  if (!loggedIn) {
    return (
      <div className="flex items-center gap-2.5 flex-wrap">
        <Link
          href="/register"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white whitespace-nowrap transition-all duration-150 hover:-translate-y-0.5"
          style={{
            background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
            boxShadow: "0 4px 12px rgba(5, 150, 105, 0.20)",
          }}
        >
          <UserPlus size={15} />
          Register
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-150 hover:bg-[var(--surface-raised)] hover:border-[var(--border-emphasis)] hover:text-[var(--text-accent)]"
          style={{
            background: "var(--surface-card)",
            border: "1px solid var(--border-default)",
            color: "var(--text-primary)",
            boxShadow: "0 1px 3px rgba(6, 78, 59, 0.04)",
          }}
        >
          <LogIn size={15} />
          Login
        </Link>
      </div>
    );
  }

  const onLogout = async () => {
    clearStoredToken();
    setLoggedOut();
    await fetch(`${BASE}/api/auth/logout`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    }).catch(() => null);
    window.location.href = "/";
  };

  return (
    <button
      onClick={onLogout}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-all duration-150 hover:bg-[var(--surface-raised)] hover:border-[var(--border-emphasis)] hover:text-[var(--text-accent)]"
      style={{
        background: "var(--surface-card)",
        border: "1px solid var(--border-default)",
        color: "var(--text-primary)",
        boxShadow: "0 1px 3px rgba(6, 78, 59, 0.04)",
      }}
    >
      <LogOut size={15} />
      Logout
    </button>
  );
}
