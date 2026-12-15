"use client";

import type { DocumentType } from "@/types";
import { cn } from "@/lib/utils";

interface DocTypeIconProps {
  type?: DocumentType | string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  xs: { box: "w-6 h-6 rounded-md", svg: 13 },
  sm: { box: "w-8 h-8 rounded-lg", svg: 16 },
  md: { box: "w-10 h-10 rounded-xl", svg: 19 },
  lg: { box: "w-12 h-12 rounded-2xl", svg: 22 },
};

function renderDuotoneGlyph(type: string | undefined, px: number) {
  const common = {
    width: px,
    height: px,
    viewBox: "0 0 24 24",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    "aria-hidden": true as const,
  };

  switch (type) {
    case "email":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="14" rx="3" fill="#34D399" fillOpacity="0.24" stroke="#059669" strokeWidth="1.75" />
          <path d="M4.5 7.5L10.8 12.2C11.5 12.7 12.5 12.7 13.2 12.2L19.5 7.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "cover_letter":
      return (
        <svg {...common}>
          <path d="M6 4.5C6 3.67 6.67 3 7.5 3H14.5L19 7.5V19.5C19 20.33 18.33 21 17.5 21H7.5C6.67 21 6 20.33 6 19.5V4.5Z" fill="#34D399" fillOpacity="0.22" stroke="#059669" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M14 3V8H19" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9.5 12H15.5M9.5 15.5H13.5" stroke="#047857" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "leave_letter":
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="#34D399" fillOpacity="0.22" stroke="#059669" strokeWidth="1.75" />
          <path d="M3.5 9.5H20.5" stroke="#059669" strokeWidth="1.75" />
          <path d="M8 3V6.5M16 3V6.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M9 14.5L11 16.5L15.5 12" stroke="#047857" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "resignation_letter":
      return (
        <svg {...common}>
          <rect x="4" y="3.5" width="13" height="17" rx="2.5" fill="#34D399" fillOpacity="0.2" stroke="#059669" strokeWidth="1.75" />
          <path d="M13 12H20.5M20.5 12L18 9.5M20.5 12L18 14.5" stroke="#047857" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7.5 8.5H11.5M7.5 12H10" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "resume":
      return (
        <svg {...common}>
          <rect x="4.5" y="3" width="15" height="18" rx="3" fill="#34D399" fillOpacity="0.2" stroke="#059669" strokeWidth="1.75" />
          <circle cx="12" cy="8.5" r="2.2" fill="#10B981" fillOpacity="0.35" stroke="#047857" strokeWidth="1.65" />
          <path d="M8.5 14C9.4 12.8 10.6 12.3 12 12.3C13.4 12.3 14.6 12.8 15.5 14" stroke="#047857" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M8.5 17.5H15.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "custom":
      return (
        <svg {...common}>
          <path d="M4 19.5L5.2 14.8L15.6 4.4C16.4 3.6 17.7 3.6 18.5 4.4L19.6 5.5C20.4 6.3 20.4 7.6 19.6 8.4L9.2 18.8L4 19.5Z" fill="#34D399" fillOpacity="0.25" stroke="#059669" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13.8 6.2L17.8 10.2" stroke="#047857" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "memo":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" fill="#34D399" fillOpacity="0.22" stroke="#059669" strokeWidth="1.75" />
          <path d="M8 9H16M8 12.5H16M8 16H12.5" stroke="#047857" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="17.5" cy="6.5" r="1.5" fill="#10B981" />
        </svg>
      );
    case "proposal":
      return (
        <svg {...common}>
          <rect x="3.5" y="7" width="17" height="13" rx="3" fill="#34D399" fillOpacity="0.22" stroke="#059669" strokeWidth="1.75" />
          <path d="M8.5 7V5.5C8.5 4.4 9.4 3.5 10.5 3.5H13.5C14.6 3.5 15.5 4.4 15.5 5.5V7" stroke="#059669" strokeWidth="1.75" />
          <path d="M3.5 12H20.5" stroke="#047857" strokeWidth="1.65" />
          <circle cx="12" cy="12" r="1.4" fill="#059669" />
        </svg>
      );
    case "agreement":
      return (
        <svg {...common}>
          <path d="M5 4.5C5 3.67 5.67 3 6.5 3H17.5C18.33 3 19 3.67 19 4.5V19.5C19 20.33 18.33 21 17.5 21H6.5C5.67 21 5 20.33 5 19.5V4.5Z" fill="#34D399" fillOpacity="0.2" stroke="#059669" strokeWidth="1.75" />
          <path d="M8.5 8.5H15.5M8.5 12H13.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
          <path d="M12.5 16.5L14 18L17 15" stroke="#047857" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "meeting_minutes":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" fill="#34D399" fillOpacity="0.22" stroke="#059669" strokeWidth="1.75" />
          <circle cx="8.5" cy="9" r="1" fill="#047857" />
          <path d="M11.5 9H16.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="8.5" cy="12.5" r="1" fill="#047857" />
          <path d="M11.5 12.5H16.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="8.5" cy="16" r="1" fill="#047857" />
          <path d="M11.5 16H14.5" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "report":
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="#34D399" fillOpacity="0.2" stroke="#059669" strokeWidth="1.75" />
          <path d="M8 16.5V12.5M12 16.5V8.5M16 16.5V10.5" stroke="#047857" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M6 4.5C6 3.67 6.67 3 7.5 3H14.5L19 7.5V19.5C19 20.33 18.33 21 17.5 21H7.5C6.67 21 6 20.33 6 19.5V4.5Z" fill="#34D399" fillOpacity="0.22" stroke="#059669" strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M14 3V8H19" stroke="#059669" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function DocTypeIcon({ type, size = "md", className }: DocTypeIconProps) {
  const cfg = SIZE_MAP[size];
  return (
    <div
      className={cn(
        "icon-frame-emerald flex items-center justify-center shrink-0",
        cfg.box,
        className
      )}
    >
      {renderDuotoneGlyph(type, cfg.svg)}
    </div>
  );
}

export function BrandLeafLogo({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 19C5 11.5 10.5 5 19 4C19 12.5 13.5 18 6 19H5Z"
        fill="rgba(255,255,255,0.28)"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M5 19C8.5 15.5 12 12.5 15.5 9"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
