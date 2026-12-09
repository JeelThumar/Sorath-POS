"use client";

import React from "react";

type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "gold"
  | "brown";

export function Badge({
  children,
  variant = "default",
  className = "",
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  const styles: Record<BadgeVariant, string> = {
    default:
      "bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)] border-[var(--color-border-hairline)]",
    success: "bg-[#e8f7f0] text-[var(--color-status-income)] border-[#bde8d4]",
    warning:
      "bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-text)] border-[#fde6b8]",
    danger: "bg-[#fdecec] text-[var(--color-status-expense)] border-[#fac6c8]",
    info: "bg-[#eef3fe] text-[#3b6ff5] border-[#c8d8fc]",
    gold: "bg-[var(--color-accent-soft)] text-[var(--color-accent-default)] border-[#fbd5c2]",
    brown:
      "bg-[var(--color-surface-inverse)] text-[var(--color-text-on-inverse)] border-[var(--color-border-inverse)]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
