"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  value,
  onChange,
  options,
  placeholder = "Select...",
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full min-h-[40px] px-3.5 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border text-left text-[13px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer focus:outline-none ${
          open
            ? "border-[var(--color-accent-default)] bg-white"
            : "border-[var(--color-border-hairline)] hover:border-[#d1d5db]"
        }`}
      >
        <span
          className={`truncate ${
            selected
              ? "text-[var(--color-text-primary)]"
              : "text-[var(--color-text-secondary)]"
          }`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[var(--color-text-secondary)] shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--color-accent-default)]" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-[14px] border border-[var(--color-border-hairline)] shadow-[0_10px_30px_-8px_rgba(17,18,20,0.16)] p-1.5 max-h-60 overflow-y-auto">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-[10px] text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--color-accent-soft)] text-[var(--color-accent-default)] font-semibold"
                    : "text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)]"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
