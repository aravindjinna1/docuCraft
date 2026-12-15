import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { variant = "primary", size = "md", loading, className, children, disabled, style, ...props },
    ref
  ) => {
    const base =
      "inline-flex items-center justify-center gap-2 font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]";

    const variants: Record<string, string> = {
      primary:
        "text-white hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(5,150,105,0.26)]",
      secondary:
        "text-[var(--text-primary)] bg-white border border-[var(--border-default)] shadow-[0_1px_3px_rgba(6,78,59,0.04)] hover:bg-[var(--surface-raised)] hover:border-[var(--border-emphasis)] hover:text-[var(--text-accent)]",
      ghost:
        "text-[var(--text-secondary)] hover:text-[var(--text-accent)] hover:bg-[var(--surface-raised)]",
      danger:
        "text-white hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(220,38,38,0.22)]",
    };

    const sizes: Record<string, string> = {
      sm: "px-3 py-1.5 text-xs",
      md: "px-4 py-2 text-sm",
      lg: "px-5 py-2.5 text-sm",
    };

    const variantStyle =
      variant === "primary"
        ? {
            background: "linear-gradient(135deg, #10B981 0%, #059669 100%)",
            boxShadow: "0 4px 12px rgba(5, 150, 105, 0.20)",
          }
        : variant === "danger"
        ? {
            background: "var(--error)",
            boxShadow: "0 4px 10px rgba(220, 38, 38, 0.18)",
          }
        : undefined;

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        style={{ ...variantStyle, ...style }}
        {...props}
      >
        {loading && (
          <span className="w-3.5 h-3.5 rounded-full border-2 border-current border-t-transparent spin" />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
