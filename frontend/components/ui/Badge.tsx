import { cn } from "@/lib/utils";

interface BadgeProps {
  children: React.ReactNode;
  color?: string;
  className?: string;
}

export function Badge({ children, color, className }: BadgeProps) {
  const accent = color ?? "#059669";
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-tight whitespace-nowrap",
        className
      )}
      style={{
        background: `${accent}14`,
        color: accent,
        border: `1px solid ${accent}2E`,
      }}
    >
      {children}
    </span>
  );
}
