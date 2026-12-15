"use client";

import Link from "next/link";
import { Lock, ArrowRight } from "lucide-react";

export function RequireAuthNotice({
  on,
  message = "Please login to create AI documents.",
}: {
  on?: boolean;
  message?: string;
}) {
  if (!on) return null;
  return (
    <div className="view-card rounded-2xl p-6 mb-4">
      <div className="flex items-start gap-4">
        <div className="icon-frame-emerald w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
          <Lock size={18} style={{ color: "var(--accent)" }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            Sign in required
          </p>
          <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {message}
          </p>
          <div className="mt-4 flex items-center gap-2.5 flex-wrap">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5"
              style={{
                background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
                boxShadow: "0 4px 12px rgba(5, 150, 105, 0.22)",
              }}
            >
              Login
              <ArrowRight size={13} />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 hover:bg-[var(--surface-raised)] hover:border-[var(--border-emphasis)]"
              style={{
                background: "var(--surface-card)",
                border: "1px solid var(--border-default)",
                color: "var(--text-primary)",
              }}
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
