"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Lock, RefreshCw, Save, ShieldCheck, Upload, Cloud } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { formatDateTimeIST } from "@/lib/datetime";
import type { AuditLog } from "@/lib/types";

export default function SettingsPage() {
  const { showToast } = useToast();
  const [businessName, setBusinessName] = useState("SORATH KHAJUR DOODH");
  const [tagline, setTagline] = useState("Farms to Family");
  const [contactNumber, setContactNumber] = useState("+91 85303 65218");
  const [businessAddress, setBusinessAddress] = useState("");
  const [receiptFooter, setReceiptFooter] = useState("");
  const [pinEnabled, setPinEnabled] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [hasPin, setHasPin] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const loadData = useCallback(async () => {
    const [sRes, aRes, syncRes] = await Promise.all([
      fetch("/api/settings"),
      fetch("/api/audit-logs?limit=40"),
      fetch("/api/sync"),
    ]);
    const sJson = await sRes.json();
    const aJson = await aRes.json();
    const syncJson = await syncRes.json();
    setSupabaseConfigured(Boolean(syncJson.configured));
    if (sJson.settings) {
      setBusinessName(sJson.settings.business_name);
      setTagline(sJson.settings.tagline);
      setContactNumber(sJson.settings.contact_number);
      setBusinessAddress(sJson.settings.business_address);
      setReceiptFooter(sJson.settings.receipt_footer);
      setPinEnabled(sJson.settings.pin_enabled === 1);
      setHasPin(Boolean(sJson.settings.has_pin));
    }
    setAuditLogs(aJson.logs ?? []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          tagline,
          contactNumber,
          businessAddress,
          receiptFooter,
          pinEnabled,
          newPin: newPin || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update settings");
      setNewPin("");
      showToast("Settings saved", "success");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error", "error");
    }
  }

  async function handleCloudSync() {
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      showToast(
        `Synced with Supabase (Pushed ${data.pushed}, Pulled ${data.pulled} records)`,
        "success"
      );
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Sync failed", "error");
    } finally {
      setSyncing(false);
    }
  }

  async function handleExportBackup() {
    const res = await fetch("/api/backup");
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sorath-pos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Full database backup exported", "success");
  }

  async function handleRestoreBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Restore failed");
      showToast("Backup restored successfully!", "success");
      loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Invalid backup file", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-[var(--color-text-primary)] tracking-[-0.3px]">
          Business Settings
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)]">
          SORATH branding, receipt customization, PIN lock & database backup
        </p>
      </div>

      {/* Official Brand Card */}
      <div className="card-minimal p-4 flex items-center gap-4">
        <img
          src="/brand/sorath-logo.jpg"
          alt="Official SORATH Logo"
          className="w-16 h-16 rounded-2xl object-cover border border-[var(--color-border-hairline)]"
        />
        <div>
          <div className="font-semibold text-base text-[var(--color-text-primary)]">
            {businessName}
          </div>
          <div className="text-xs font-medium text-[var(--color-accent-default)]">
            {tagline}
          </div>
          <div className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
            Currency: INR (₹) • Timezone: Asia/Kolkata • Date Format: DD/MM/YYYY
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="card-minimal p-4 sm:p-5 space-y-4"
      >
        <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
          Business & Receipt Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Business Name
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Contact Number
            </label>
            <input
              type="text"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Business Address
            </label>
            <input
              type="text"
              value={businessAddress}
              onChange={(e) => setBusinessAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
            Receipt Footer Message
          </label>
          <input
            type="text"
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm"
          />
        </div>

        <div className="border-t border-[var(--color-border-hairline)] pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--color-text-primary)]" />
              <div>
                <div className="font-semibold text-sm text-[var(--color-text-primary)]">
                  Owner PIN Lock
                </div>
                <div className="text-xs text-[var(--color-text-secondary)]">
                  Require a 4–6 digit PIN when opening the app
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={pinEnabled}
              onChange={(e) => setPinEnabled(e.target.checked)}
              className="w-5 h-5 accent-[var(--color-accent-default)] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              {hasPin ? "Change PIN (leave blank to keep current)" : "Set 4–6 Digit PIN"}
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="e.g. 1234"
              className="w-full sm:w-56 px-3.5 py-2 rounded-[12px] bg-[var(--color-surface-secondary)] border border-[var(--color-border-hairline)] text-sm"
            />
          </div>
        </div>

        <Button type="submit" variant="primary">
          <Save className="w-4 h-4" />
          Save Settings
        </Button>
      </form>

      {/* Cloud Sync (Supabase) */}
      <div className="card-minimal p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[var(--color-surface-secondary)] flex items-center justify-center">
              <Cloud className="w-4 h-4 text-[var(--color-accent-default)]" />
            </div>
            <div>
              <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
                Supabase Cloud Sync (Jeel & Meet)
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {supabaseConfigured
                  ? "Connected — Orders, expenses & sessions sync across both accounts"
                  : "Waiting for NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local"}
              </p>
            </div>
          </div>
          <Badge variant={supabaseConfigured ? "success" : "warning"}>
            {supabaseConfigured ? "Connected" : "Local Only"}
          </Badge>
        </div>

        <Button
          variant="gold"
          size="sm"
          disabled={!supabaseConfigured || syncing}
          onClick={handleCloudSync}
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing..." : "Sync Now with Supabase"}
        </Button>
      </div>

      {/* Data Management: Backup & Restore */}
      <div className="card-minimal p-4 sm:p-5 space-y-3">
        <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
          Data Backup & Restore
        </h2>
        <p className="text-xs text-[var(--color-text-secondary)]">
          Export a complete JSON snapshot of all orders, sessions, expenses,
          products, inventory & audit logs.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" onClick={handleExportBackup}>
            <Download className="w-4 h-4" />
            Export Full Backup
          </Button>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[var(--color-border-hairline)] text-[13px] font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-secondary)] cursor-pointer">
            <Upload className="w-4 h-4" />
            Restore from Backup
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreBackup}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="card-minimal p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[var(--color-surface-secondary)] flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-[var(--color-text-primary)]" />
          </div>
          <h2 className="font-semibold text-[15px] text-[var(--color-text-primary)]">
            Recent Audit Logs
          </h2>
        </div>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-[12px] bg-[var(--color-surface-secondary)] text-xs flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {log.action}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                    {log.entity_id}
                  </span>
                  {log.is_late_entry === 1 && (
                    <Badge variant="warning">Late Entry</Badge>
                  )}
                </div>
                {log.reason && (
                  <div className="text-[var(--color-text-secondary)] mt-0.5">
                    Reason: {log.reason}
                  </div>
                )}
              </div>
              <div className="text-[11px] text-[var(--color-text-secondary)] shrink-0">
                {formatDateTimeIST(log.created_at)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
