"use client";

import React from "react";

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  accent = "default",
}: {
  label: string;
  value: string;
  subtext?: string;
  icon?: React.ReactNode;
  accent?: "default" | "gold" | "brown" | "success" | "danger";
}) {
  const accentClasses = {
    default:
      "bg-[var(--color-surface-card)] border-[var(--color-border-hairline)]",
    gold: "bg-[var(--color-surface-card)] border-[#fbd5c2]",
    brown:
      "bg-[var(--color-surface-inverse)] text-[var(--color-text-on-inverse)] border-[var(--color-border-inverse)]",
    success: "bg-[var(--color-surface-card)] border-[#bde8d4]",
    danger: "bg-[var(--color-surface-card)] border-[#fac6c8]",
  };

  const isDark = accent === "brown";

  return (
    <div
      className={`rounded-[16px] border p-5 transition-all ${accentClasses[accent]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {icon && (
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                isDark
                  ? "bg-[#2a2b2e] text-[var(--color-accent-default)]"
                  : "bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)]"
              }`}
            >
              {icon}
            </div>
          )}
          <span
            className={`text-[13px] font-medium truncate ${
              isDark
                ? "text-[var(--color-text-on-inverse-secondary)]"
                : "text-[var(--color-text-secondary)]"
            }`}
          >
            {label}
          </span>
        </div>
      </div>
      <div
        className={`mt-3 text-[24px] sm:text-[26px] font-medium tracking-[-0.5px] tabular-nums ${
          isDark ? "text-white" : "text-[var(--color-text-primary)]"
        }`}
      >
        {value}
      </div>
      {subtext && (
        <div
          className={`mt-1 text-[12px] ${
            isDark
              ? "text-[var(--color-text-on-inverse-secondary)]"
              : "text-[var(--color-text-secondary)]"
          }`}
        >
          {subtext}
        </div>
      )}
    </div>
  );
}
