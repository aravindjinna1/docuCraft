"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FilePlus2,
  BookOpen,
  Clock,
  Settings,
  ChevronLeft,
  ChevronRight,
  PenLine,
  BrainCircuit,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useMobileSidebarToggle } from "@/components/layout/MobileSidebarToggleContext";
import { BrandLeafLogo } from "@/components/ui/DocTypeIcon";

const WORKSPACE_NAV = [
  { href: "/", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/aiDocHandler", icon: BrainCircuit, label: "Doc Handler" },
  { href: "/generate", icon: FilePlus2, label: "Generate" },
  { href: "/editor", icon: PenLine, label: "Manual Editor" },
];

const LIBRARY_NAV = [
  { href: "/templates", icon: BookOpen, label: "Templates" },
  { href: "/history", icon: Clock, label: "History" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const { open, close } = useMobileSidebarToggle();

  useEffect(() => {
    if (open) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const width = collapsed ? 72 : 248;

  const renderNavLink = ({
    href,
    icon: Icon,
    label,
  }: {
    href: string;
    icon: typeof LayoutDashboard;
    label: string;
  }) => {
    const isActive = href === "/" ? pathname === "/" : pathname.startsWith(href);

    return (
      <Link
        key={href}
        href={href}
        title={collapsed ? label : undefined}
        onClick={() => close()}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 group whitespace-nowrap",
          collapsed ? "justify-center px-0" : "",
          isActive
            ? "font-semibold"
            : "font-medium hover:bg-[#F3F8F5] hover:translate-x-0.5"
        )}
        style={{
          color: isActive ? "#047857" : "var(--text-secondary)",
          background: isActive ? "#E8F6EE" : "transparent",
        }}
      >
        <Icon
          size={17}
          strokeWidth={isActive ? 2.2 : 1.85}
          className="shrink-0 transition-colors duration-150"
          style={{
            color: isActive ? "#059669" : "var(--text-muted)",
          }}
        />
        {!collapsed && <span className="truncate">{label}</span>}
      </Link>
    );
  };

  const SidebarContent = (
    <aside
      className="flex flex-col h-full w-full shrink-0 transition-all duration-200 ease-out"
      style={{
        width,
        background: "#FFFFFF",
        boxShadow: "4px 0 24px rgba(10, 68, 44, 0.04)",
      }}
    >
      {/* Brand */}
      <div className="flex items-center h-16 px-5 shrink-0">
        <Link
          href="/"
          className="flex items-center gap-3 group min-w-0"
          onClick={() => close()}
        >
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
            style={{
              background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
              boxShadow: "0 6px 14px rgba(5, 150, 105, 0.24)",
            }}
          >
            <BrandLeafLogo size={17} />
          </div>

          {!collapsed && (
            <div className="overflow-hidden">
              <span
                className="font-bold text-[15px] tracking-tight leading-none block whitespace-nowrap"
                style={{ color: "var(--text-primary)" }}
              >
                DocuCraft
              </span>
              <span
                className="text-[11px] font-medium leading-none block mt-1 whitespace-nowrap"
                style={{ color: "var(--text-muted)" }}
              >
                Document Studio
              </span>
            </div>
          )}
        </Link>
      </div>

      {/* Primary Quick Action */}
      <div className={cn("px-4 pt-2 pb-4 shrink-0", collapsed && "px-3")}>
        <Link
          href="/generate"
          onClick={() => close()}
          title={collapsed ? "Create Document" : undefined}
          className={cn(
            "flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap",
            collapsed ? "px-0 w-full" : "px-3.5 w-full"
          )}
          style={{
            background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
            boxShadow: "0 4px 14px rgba(5, 150, 105, 0.24)",
          }}
        >
          <FilePlus2 size={15} strokeWidth={2.1} className="shrink-0" />
          {!collapsed && <span>New Document</span>}
        </Link>
      </div>

      {/* Nav sections spanning full vertical height */}
      <nav className="flex-1 px-3 py-1 space-y-6 overflow-y-auto">
        <div>
          {!collapsed && (
            <p
              className="px-3 mb-2 text-[11px] font-semibold tracking-wide"
              style={{ color: "var(--text-muted)" }}
            >
              Workspace
            </p>
          )}
          <div className="space-y-1">{WORKSPACE_NAV.map(renderNavLink)}</div>
        </div>

        <div>
          {!collapsed && (
            <p
              className="px-3 mb-2 text-[11px] font-semibold tracking-wide"
              style={{ color: "var(--text-muted)" }}
            >
              Library & Account
            </p>
          )}
          <div className="space-y-1">{LIBRARY_NAV.map(renderNavLink)}</div>
        </div>
      </nav>

      {/* Pinned bottom controls */}
      <div className="shrink-0 p-3 mt-auto">
        {!collapsed && (
          <div
            className="mb-2.5 px-3.5 py-3 rounded-xl"
            style={{ background: "#F3F8F5" }}
          >
            <p
              className="text-xs font-semibold"
              style={{ color: "var(--text-primary)" }}
            >
              DocuCraft Studio
            </p>
            <p
              className="text-[11px] mt-0.5 leading-snug"
              style={{ color: "var(--text-muted)" }}
            >
              Fast drafting, editing & Q&A
            </p>
          </div>
        )}

        <button
          onClick={() => setCollapsed((v) => !v)}
          className="w-full hidden lg:flex items-center justify-center h-9 rounded-xl transition-all duration-150 hover:bg-[#F3F8F5] hover:text-[var(--text-primary)] cursor-pointer"
          style={{ color: "var(--text-muted)" }}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          {!collapsed && <span className="ml-2 text-xs font-medium">Collapse menu</span>}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {/* Mobile overlay sidebar */}
      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          open ? "pointer-events-auto" : "pointer-events-none"
        )}
      >
        <div
          className={cn(
            "absolute inset-0 bg-[#0F2419]/25 backdrop-blur-[2px] transition-opacity duration-200",
            open ? "opacity-100" : "opacity-0"
          )}
          onClick={() => close()}
        />
        <div
          className={cn(
            "absolute left-0 top-0 bottom-0 transition-transform duration-200 ease-out",
            open ? "translate-x-0" : "-translate-x-full"
          )}
          style={{ width }}
        >
          {SidebarContent}
        </div>
      </div>

      {/* Desktop sidebar — full viewport height from top to bottom */}
      <div className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen shrink-0">
        {SidebarContent}
      </div>
    </>
  );
}
