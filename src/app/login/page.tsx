"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail, LogIn } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

const QUICK_PROFILES = [
  { name: "Jeel", email: "jeelthumar26@gmail.com" },
  { name: "Meet", email: "meetgajjar9976@gmail.com" },
];

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState("jeelthumar26@gmail.com");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        return;
      }
      showToast(`Welcome back, ${data.user.name}!`, "success");
      router.replace("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-canvas)] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[400px] space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <img
            src="/brand/sorath-logo.jpg"
            alt="SORATH KHAJUR DOODH"
            className="w-20 h-20 rounded-[22px] object-cover mx-auto border border-[var(--color-border-hairline)] shadow-sm"
          />
          <div>
            <h1 className="text-[24px] font-semibold text-[var(--color-text-primary)] tracking-[-0.5px]">
              SORATH POS
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              SORATH KHAJUR DOODH • Farms to Family
            </p>
          </div>
        </div>

        {/* Login Card */}
        <form
          onSubmit={handleLogin}
          className="card-minimal p-5 sm:p-6 space-y-4"
        >
          {/* Quick Profile Picker */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-text-secondary)]">
              Select Owner Profile
            </div>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_PROFILES.map((p) => {
                const selected = email.toLowerCase() === p.email.toLowerCase();
                return (
                  <button
                    key={p.email}
                    type="button"
                    onClick={() => {
                      setEmail(p.email);
                      setError("");
                    }}
                    className={`p-2.5 rounded-[12px] border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      selected
                        ? "bg-[var(--color-surface-inverse)] text-white border-[var(--color-border-inverse)]"
                        : "bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)] border-[var(--color-border-hairline)] hover:bg-[#e5e7eb]/70"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                        selected
                          ? "bg-[var(--color-accent-default)] text-white"
                          : "bg-white text-[var(--color-text-primary)]"
                      }`}
                    >
                      {p.name[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{p.name}</div>
                      <div
                        className={`text-[10px] truncate ${
                          selected
                            ? "text-[var(--color-text-on-inverse-secondary)]"
                            : "text-[var(--color-text-secondary)]"
                        }`}
                      >
                        Owner
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                Email or Name
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jeelthumar26@gmail.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-default)] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-10 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-default)] focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-[12px] bg-[#fdecec] border border-[#fac6c8] text-xs font-medium text-[var(--color-status-expense)] text-center">
              {error}
            </div>
          )}

          <Button type="submit" variant="gold" size="lg" fullWidth disabled={loading}>
            <LogIn className="w-4 h-4" />
            {loading ? "Signing in..." : "Sign In to POS"}
          </Button>
        </form>

        <p className="text-center text-[11px] text-[var(--color-text-secondary)]">
          Offline-first SQLite POS • Asia/Kolkata (IST)
        </p>
      </div>
    </div>
  );
}
