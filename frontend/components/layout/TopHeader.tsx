"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { FilePlus2, Menu, CheckCircle2, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useMobileSidebarToggle } from "@/components/layout/MobileSidebarToggleContext";

const PAGE_META: Record<string, { title: string }> = {
  "/": { title: "Dashboard" },
  "/generate": { title: "Generate Document" },
  "/history": { title: "History" },
  "/templates": { title: "Templates" },
  "/settings": { title: "Settings" },
  "/editor": { title: "Manual Editor" },
  "/aiDocHandler": { title: "AI Doc Handler" },
  "/login": { title: "Sign In" },
  "/register": { title: "Create Account" },
};

export function TopHeader() {
  const pathname = usePathname();
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const { toggle } = useMobileSidebarToggle();
  const meta = PAGE_META[pathname] ?? { title: "DocuCraft" };

  useEffect(() => {
    const API = "";
    fetch(`${API}/health`, { signal: AbortSignal.timeout(3000) })
      .then((r) => setApiOk(r.ok))
      .catch(() => setApiOk(false));
  }, []);

  return (
    <header
      className="sticky top-0 z-30 flex items-center justify-between gap-6 px-5 sm:px-8 shrink-0 backdrop-blur-md"
      style={{
        height: 64,
        background: "rgba(255, 255, 255, 0.88)",
        boxShadow: "0 1px 12px rgba(10, 68, 44, 0.04)",
      }}
    >
      {/* Page title & mobile menu */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={toggle}
          className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-[var(--surface-raised)]"
          style={{
            color: "var(--text-secondary)",
            background: "var(--surface-base)",
          }}
          aria-label="Toggle navigation"
        >
          <Menu size={17} />
        </button>
        <h1
          className="font-semibold text-[16px] tracking-tight truncate"
          style={{ color: "var(--text-primary)" }}
        >
          {meta.title}
        </h1>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-4 shrink-0">
        {apiOk !== null && (
          <div
            className="hidden sm:flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
            style={{
              color: apiOk ? "var(--text-accent)" : "var(--error)",
            }}
          >
            {apiOk ? <CheckCircle2 size={13} /> : <WifiOff size={13} />}
            <span>{apiOk ? "Workspace ready" : "Connection offline"}</span>
          </div>
        )}

        {pathname !== "/generate" && (
          <Link
            href="/generate"
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0"
            style={{
              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
              boxShadow: "0 4px 12px rgba(5, 150, 105, 0.22)",
            }}
          >
            <FilePlus2 size={14} strokeWidth={2.1} />
            <span>New Document</span>
          </Link>
        )}
      </div>
    </header>
  );
}
