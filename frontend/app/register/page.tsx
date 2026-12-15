"use client";

import { useState } from "react";
import { ArrowRight, UserPlus, Mail, Lock, User } from "lucide-react";
import Link from "next/link";
import { setStoredToken } from "@/lib/auth";
import { BrandLeafLogo } from "@/components/ui/DocTypeIcon";

const BASE = "";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${BASE}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: username.trim(), email: email.trim(), password }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const err = (json?.error as string) ?? "Registration failed";
        const details = json?.details;
        const detailsText = Array.isArray(details)
          ? details.map((d: any) => d.msg ?? JSON.stringify(d)).join("; ")
          : typeof details === "string"
            ? details
            : null;

        setError(detailsText ? `${err}: ${detailsText}` : err);
        return;
      }

      if (json?.token) {
        setStoredToken(json.token);
      }

      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md py-6 space-y-6 fade-in">
      <div className="flex items-center gap-3.5">
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          style={{
            background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
            boxShadow: "0 6px 16px rgba(5, 150, 105, 0.24)",
          }}
        >
          <BrandLeafLogo size={20} />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Create account
          </h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
            Save your document history and writing preferences.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="view-card rounded-2xl p-6 sm:p-7">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: "var(--text-secondary)" }}>
              Username
            </label>
            <div className="relative">
              <User
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your name"
                className="form-input pl-10"
                style={{ height: 42 }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: "var(--text-secondary)" }}>
              Email
            </label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="form-input pl-10"
                style={{ height: 42 }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-2" style={{ color: "var(--text-secondary)" }}>
              Password
            </label>
            <div className="relative">
              <Lock
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                type="password"
                className="form-input pl-10"
                style={{ height: 42 }}
              />
            </div>
          </div>

          {error && (
            <div
              className="p-3 rounded-xl text-xs font-medium"
              style={{
                background: "var(--error-dim)",
                border: "1px solid rgba(220, 38, 38, 0.22)",
                color: "var(--error)",
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer transition-all duration-150 hover:-translate-y-0.5 disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
              boxShadow: "0 4px 14px rgba(5, 150, 105, 0.24)",
            }}
          >
            {loading ? (
              "Creating account…"
            ) : (
              <>
                <UserPlus size={15} />
                Register
                <ArrowRight size={14} />
              </>
            )}
          </button>

          <div className="text-center text-xs pt-1" style={{ color: "var(--text-muted)" }}>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold hover:underline"
              style={{ color: "var(--accent)" }}
            >
              Login
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}
