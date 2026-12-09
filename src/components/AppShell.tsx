"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Plus,
  History,
  ReceiptText,
  MoreHorizontal,
  Package,
  Boxes,
  Wallet,
  BarChart3,
  Settings,
  Lock,
  LogOut,
  Smartphone,
  X,
} from "lucide-react";
import { Button } from "./ui/Button";

const PRIMARY_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/history", label: "History", icon: History },
  { href: "/orders/new", label: "New Order", icon: Plus, prominent: true },
  { href: "/expenses", label: "Expenses", icon: ReceiptText },
];

const MORE_ITEMS = [
  { href: "/products", label: "Products & Menu", desc: "Prices, images & categories", icon: Package },
  { href: "/inventory", label: "Inventory", desc: "Finished stock & movements", icon: Boxes },
  { href: "/counter", label: "Cash Counter", desc: "Sessions, cash & late entries", icon: Wallet },
  { href: "/reports", label: "Reports", desc: "Daily, sales & CSV/PDF export", icon: BarChart3 },
  { href: "/settings", label: "Settings", desc: "Business info, PIN & backup", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";

  const [moreOpen, setMoreOpen] = useState(false);
  const [pinLocked, setPinLocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [authUser, setAuthUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIos(/iphone|ipad|ipod/.test(ua));

    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        }
      );
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  useEffect(() => {
    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        setAuthUser(d.user ?? null);
        setAuthChecked(true);
        if (!d.user && pathname !== "/login") {
          router.replace("/login");
        }
      })
      .catch(() => setAuthChecked(true));
  }, [pathname, router]);

  useEffect(() => {
    if (isLoginPage) return;
    const unlocked = sessionStorage.getItem("sorath_pin_unlocked") === "1";
    if (unlocked) return;
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.pin_enabled === 1) {
          setPinLocked(true);
        }
      })
      .catch(() => {});
  }, [isLoginPage]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setPinError("");
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: pinInput }),
    });
    const data = await res.json();
    if (data.valid) {
      sessionStorage.setItem("sorath_pin_unlocked", "1");
      setPinLocked(false);
      setPinInput("");
    } else {
      setPinError("Incorrect PIN. Please try again.");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setAuthUser(null);
    setMoreOpen(false);
    router.replace("/login");
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (authChecked && !authUser) {
    return null;
  }

  const isMoreRoute = MORE_ITEMS.some((m) => pathname.startsWith(m.href));

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--color-bg-canvas)]">
      {/* Desktop / Tablet Ledger·Ember Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[var(--color-surface-card)] border-r border-[var(--color-border-hairline)] z-30">
        <div className="p-5 flex items-center gap-3">
          <img
            src="/brand/sorath-logo.jpg"
            alt="SORATH Logo"
            className="w-11 h-11 rounded-xl object-cover border border-[var(--color-border-hairline)] shrink-0"
          />
          <div className="min-w-0">
            <div className="font-semibold text-[15px] tracking-[-0.2px] text-[var(--color-text-primary)] truncate">
              SORATH POS
            </div>
            <div className="text-[11px] text-[var(--color-text-secondary)] font-normal truncate">
              Khajur Doodh • Ember
            </div>
          </div>
        </div>

        <div className="px-4 pb-3">
          <Link
            href="/orders/new"
            className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-full bg-[var(--color-accent-default)] text-white font-medium text-[13px] hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Order
          </Link>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          {[
            { href: "/", label: "Dashboard", icon: LayoutDashboard },
            { href: "/history", label: "Order History", icon: History },
            { href: "/expenses", label: "Expenses", icon: ReceiptText },
            ...MORE_ITEMS,
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-full text-[13px] font-medium transition-all ${
                  active
                    ? "bg-[var(--color-action-primary)] text-white"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-[var(--color-accent-default)]" : "text-[var(--color-text-secondary)]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[var(--color-border-hairline)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-full bg-[var(--color-surface-inverse)] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {authUser?.name?.[0] ?? "S"}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                {authUser?.name ?? "Owner"}
              </div>
              <div className="text-[10px] text-[var(--color-text-secondary)] truncate">
                Farms to Family
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="w-8 h-8 rounded-full bg-[var(--color-surface-secondary)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-status-expense)] cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation — Ledger·Ember */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-xl border-t border-[var(--color-border-hairline)] pb-safe">
        <div className="grid grid-cols-5 items-end px-2 pt-1.5 pb-1">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.href === "/"
                ? pathname === "/"
                : pathname.startsWith(tab.href);

            if (tab.prominent) {
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className="flex flex-col items-center justify-center -mt-4"
                >
                  <div
                    className={`w-13 h-13 rounded-full flex items-center justify-center shadow-lg border-2 border-white transition-transform active:scale-95 ${
                      active
                        ? "bg-[var(--color-action-primary)] text-white"
                        : "bg-[var(--color-accent-default)] text-white"
                    }`}
                  >
                    <Icon className="w-6 h-6 stroke-[2.2]" />
                  </div>
                  <span
                    className={`text-[10px] font-medium mt-1 ${
                      active
                        ? "text-[var(--color-text-primary)]"
                        : "text-[var(--color-text-secondary)]"
                    }`}
                  >
                    {tab.label}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                  active
                    ? "text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-secondary)]"
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? "stroke-[2.2]" : "stroke-[1.75]"}`} />
                <span className="text-[10px] font-medium mt-1">{tab.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl cursor-pointer ${
              isMoreRoute || moreOpen
                ? "text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)]"
            }`}
          >
            <MoreHorizontal className="w-5 h-5 stroke-[1.75]" />
            <span className="text-[10px] font-medium mt-1">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#111214]/45 backdrop-blur-[3px] flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="w-full bg-[var(--color-bg-canvas)] rounded-t-[24px] border-t border-[var(--color-border-hairline)] p-5 pb-8 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/brand/sorath-logo.jpg"
                  alt="SORATH"
                  className="w-9 h-9 rounded-xl object-cover border border-[var(--color-border-hairline)]"
                />
                <div>
                  <div className="font-semibold text-sm text-[var(--color-text-primary)]">
                    {authUser?.name ? `Signed in as ${authUser.name}` : "SORATH Management"}
                  </div>
                  <div className="text-[11px] text-[var(--color-text-secondary)]">
                    Menu, Inventory, Counter & Reports
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[var(--color-border-hairline)] flex items-center justify-center text-[var(--color-text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-3.5 p-3.5 rounded-[16px] border transition-colors ${
                      active
                        ? "bg-[var(--color-surface-inverse)] text-white border-[var(--color-border-inverse)]"
                        : "bg-white text-[var(--color-text-primary)] border-[var(--color-border-hairline)] hover:bg-[var(--color-surface-secondary)]"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-[#2a2b2e] text-[var(--color-accent-default)]"
                          : "bg-[var(--color-surface-secondary)] text-[var(--color-text-primary)]"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-sm">{item.label}</div>
                      <div
                        className={`text-xs ${
                          active
                            ? "text-[var(--color-text-on-inverse-secondary)]"
                            : "text-[var(--color-text-secondary)]"
                        }`}
                      >
                        {item.desc}
                      </div>
                    </div>
                  </Link>
                );
              })}

              {!isStandalone && installPrompt && (
                <button
                  type="button"
                  onClick={async () => {
                    await installPrompt.prompt();
                    await installPrompt.userChoice;
                    setInstallPrompt(null);
                  }}
                  className="flex items-center justify-center gap-2 p-3 rounded-full bg-[var(--color-accent-default)] text-white text-sm font-medium mt-1 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  Install App on Phone
                </button>
              )}

              {!isStandalone && isIos && !installPrompt && (
                <div className="p-3 rounded-[14px] bg-white border border-[var(--color-border-hairline)] text-xs text-[var(--color-text-secondary)] text-center">
                  On iPhone: tap <strong className="text-[var(--color-text-primary)]">Share</strong> →{" "}
                  <strong className="text-[var(--color-text-primary)]">Add to Home Screen</strong> to install SORATH POS.
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center justify-center gap-2 p-3 rounded-full bg-[#fdecec] text-[var(--color-status-expense)] border border-[#fac6c8] text-sm font-medium mt-1 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Owner PIN Lock Overlay */}
      {pinLocked && (
        <div className="fixed inset-0 z-[200] bg-[var(--color-surface-inverse)] flex items-center justify-center p-5">
          <form
            onSubmit={handleUnlock}
            className="w-full max-w-sm bg-white rounded-[24px] p-6 shadow-2xl border border-[var(--color-border-hairline)] space-y-5 text-center"
          >
            <img
              src="/brand/sorath-logo.jpg"
              alt="SORATH"
              className="w-20 h-20 rounded-2xl object-cover mx-auto border border-[var(--color-border-hairline)]"
            />
            <div>
              <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
                SORATH POS Locked
              </h1>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                Enter your owner PIN to continue
              </p>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--color-text-secondary)] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter 4-6 digit PIN"
                className="w-full pl-10 pr-4 py-3 rounded-full bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-center text-lg tracking-widest font-semibold text-[var(--color-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-default)]"
                autoFocus
              />
            </div>
            {pinError && (
              <p className="text-xs font-medium text-[var(--color-status-expense)]">
                {pinError}
              </p>
            )}
            <Button type="submit" fullWidth size="lg">
              Unlock POS
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
