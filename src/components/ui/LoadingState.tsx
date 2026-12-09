"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export function PageLoader({
  label = "Loading...",
}: {
  label?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="relative flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--color-surface-card)] border border-[var(--color-border-hairline)] shadow-xs mb-3">
        <img
          src="/brand/sorath-logo.jpg"
          alt="SORATH"
          className="w-10 h-10 rounded-xl object-cover opacity-90"
        />
        <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-[var(--color-action-primary)] text-white flex items-center justify-center shadow-xs">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        </span>
      </div>
      <p className="text-xs font-medium text-[var(--color-text-secondary)]">
        {label}
      </p>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-40 rounded-[16px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-card)] p-5 flex flex-col justify-between"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[var(--color-surface-secondary)]" />
              <div className="h-3.5 w-24 rounded-full bg-[var(--color-surface-secondary)]" />
            </div>
            <div className="h-7 w-28 rounded-lg bg-[var(--color-surface-secondary)]" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-10 rounded-[12px] bg-[var(--color-surface-secondary)]" />
              <div className="h-10 rounded-[12px] bg-[var(--color-surface-secondary)]" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-56 rounded-[16px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-card)]" />
        <div className="h-56 rounded-[16px] border border-[var(--color-border-hairline)] bg-[var(--color-surface-card)]" />
      </div>
    </div>
  );
}
