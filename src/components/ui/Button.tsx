"use client";

import React from "react";
import { Loader2 } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "gold" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  fullWidth?: boolean;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  className = "",
  children,
  disabled,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium rounded-full transition-all duration-150 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none cursor-pointer select-none tracking-[-0.01em]";

  const variants = {
    primary:
      "bg-[var(--color-action-primary)] text-[var(--color-text-on-primary)] hover:opacity-90",
    gold: "bg-[var(--color-accent-default)] text-[var(--color-text-on-accent)] hover:opacity-90",
    secondary:
      "bg-[var(--color-action-secondary)] text-[var(--color-text-primary)] hover:bg-[#e5e7eb]",
    outline:
      "bg-[var(--color-surface-card)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)]",
    danger:
      "bg-[var(--color-status-expense)] text-white hover:opacity-90",
    ghost:
      "bg-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)]",
  };

  const sizes = {
    sm: "min-h-[36px] px-3.5 py-1.5 text-xs",
    md: "min-h-[42px] px-4.5 py-2 text-[13px]",
    lg: "min-h-[48px] px-5 py-3 text-[15px]",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${
        fullWidth ? "w-full" : ""
      } ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
