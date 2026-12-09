"use client";

import React from "react";
import { Download, Share2, CheckCircle2 } from "lucide-react";
import { jsPDF } from "jspdf";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { useToast } from "./ui/Toast";
import {
  formatBusinessDate,
  formatDateTimeIST,
  formatINR,
} from "@/lib/datetime";
import type { Order } from "@/lib/types";

export function ReceiptModal({
  open,
  onClose,
  order,
  businessName = "SORATH KHAJUR DOODH",
  tagline = "Farms to Family",
  contactNumber = "+91 85303 65218",
  receiptFooter = "Thank you for choosing SORATH! Farms to Family.",
}: {
  open: boolean;
  onClose: () => void;
  order: Order | null;
  businessName?: string;
  tagline?: string;
  contactNumber?: string;
  receiptFooter?: string;
}) {
  const { showToast } = useToast();

  if (!order) return null;

  function handleDownloadPdf() {
    if (!order) return;
    const doc = new jsPDF({ unit: "mm", format: [80, 180] });
    let y = 10;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(businessName, 40, y, { align: "center" });
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(tagline, 40, y, { align: "center" });
    y += 4;
    doc.text(contactNumber, 40, y, { align: "center" });
    y += 5;
    doc.line(5, y, 75, y);
    y += 5;

    doc.setFontSize(8);
    doc.text(`Order: ${order.id}`, 5, y);
    y += 4;
    doc.text(`Time: ${formatDateTimeIST(order.created_at)}`, 5, y);
    y += 4;
    doc.text(`Business Date: ${formatBusinessDate(order.business_date)}`, 5, y);
    y += 4;
    doc.text(`Payment: ${order.payment_method} (${order.status.toUpperCase()})`, 5, y);
    y += 4;
    if (order.is_late_entry === 1) {
      doc.setFont("helvetica", "bold");
      doc.text("Late Entry - Previous Closed Session", 5, y);
      doc.setFont("helvetica", "normal");
      y += 4;
    }

    doc.line(5, y, 75, y);
    y += 5;

    doc.setFont("helvetica", "bold");
    doc.text("Item", 5, y);
    doc.text("Qty", 48, y, { align: "right" });
    doc.text("Amt", 75, y, { align: "right" });
    y += 4;
    doc.setFont("helvetica", "normal");

    for (const item of order.items ?? []) {
      const name = item.product_name.slice(0, 22);
      doc.text(name, 5, y);
      doc.text(String(item.quantity), 48, y, { align: "right" });
      doc.text(`Rs.${item.line_total}`, 75, y, { align: "right" });
      y += 4.5;
    }

    y += 1;
    doc.line(5, y, 75, y);
    y += 5;
    doc.text("Subtotal:", 5, y);
    doc.text(`Rs.${order.subtotal}`, 75, y, { align: "right" });
    y += 4;
    if (order.discount > 0) {
      doc.text("Discount:", 5, y);
      doc.text(`-Rs.${order.discount}`, 75, y, { align: "right" });
      y += 4;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("TOTAL:", 5, y);
    doc.text(`Rs.${order.total}`, 75, y, { align: "right" });
    y += 7;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const splitFooter = doc.splitTextToSize(receiptFooter, 70);
    doc.text(splitFooter, 40, y, { align: "center" });

    doc.save(`${order.id}-receipt.pdf`);
    showToast("Receipt PDF downloaded", "success");
  }

  async function handleShare() {
    if (!order) return;
    const lines = [
      `*${businessName}*`,
      `${tagline}`,
      `Order: ${order.id}`,
      `Business Date: ${formatBusinessDate(order.business_date)}`,
      `Time: ${formatDateTimeIST(order.created_at)}`,
      `-------------------`,
      ...(order.items ?? []).map(
        (i) => `${i.product_name} x${i.quantity} = ${formatINR(i.line_total)}`
      ),
      `-------------------`,
      order.discount > 0 ? `Discount: -${formatINR(order.discount)}` : null,
      `*Total: ${formatINR(order.total)}* (${order.payment_method})`,
      receiptFooter,
    ]
      .filter(Boolean)
      .join("\n");

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${businessName} Receipt ${order.id}`,
          text: lines,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(lines);
    showToast("Receipt copied to clipboard for sharing", "success");
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Digital Receipt"
      subtitle={order.id}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="bg-white rounded-[16px] border border-[var(--color-border-hairline)] p-5 space-y-4">
          <div className="text-center space-y-1.5 border-b border-dashed border-[var(--color-border-hairline)] pb-4">
            <img
              src="/brand/sorath-logo.jpg"
              alt="SORATH Logo"
              className="w-16 h-16 rounded-xl object-cover mx-auto border border-[var(--color-border-hairline)]"
            />
            <h3 className="text-base font-semibold text-[var(--color-text-primary)] tracking-[-0.2px]">
              {businessName}
            </h3>
            <p className="text-[11px] font-medium tracking-wider uppercase text-[var(--color-accent-default)]">
              {tagline}
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">{contactNumber}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <div className="text-[var(--color-text-secondary)]">Order Number</div>
              <div className="font-mono font-semibold text-[var(--color-text-primary)]">
                {order.id}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant={order.status === "completed" ? "success" : "danger"}>
                {order.status === "completed" ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : null}
                {order.status.toUpperCase()}
              </Badge>
              <Badge variant={order.payment_method === "Cash" ? "brown" : "gold"}>
                {order.payment_method}
              </Badge>
            </div>
          </div>

          {order.is_late_entry === 1 && (
            <div className="px-3 py-2 rounded-[12px] bg-[var(--color-status-warning-bg)] border border-[#fde6b8] text-[11px] font-medium text-[var(--color-status-warning-text)]">
              Late Entry – Added to Previous Closed Session
              {order.late_entry_reason ? ` (${order.late_entry_reason})` : ""}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs bg-[var(--color-surface-secondary)] p-3 rounded-[12px]">
            <div>
              <div className="text-[var(--color-text-secondary)]">Actual Time</div>
              <div className="font-medium text-[var(--color-text-primary)]">
                {formatDateTimeIST(order.created_at)}
              </div>
            </div>
            <div>
              <div className="text-[var(--color-text-secondary)]">Business Date</div>
              <div className="font-semibold text-[var(--color-text-primary)]">
                {formatBusinessDate(order.business_date)}
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-b border-dashed border-[var(--color-border-hairline)] py-3">
            {(order.items ?? []).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[var(--color-text-primary)] truncate">
                    {item.product_name}
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                    {formatINR(item.unit_price)} × {item.quantity}
                  </div>
                </div>
                <div className="font-semibold text-[var(--color-text-primary)] tabular-nums shrink-0">
                  {formatINR(item.line_total)}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-[var(--color-text-secondary)]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[var(--color-status-income)]">
                <span>Discount</span>
                <span className="tabular-nums">-{formatINR(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-semibold text-[var(--color-text-primary)] pt-1 border-t border-[var(--color-border-hairline)]">
              <span>Total Paid</span>
              <span className="tabular-nums">{formatINR(order.total)}</span>
            </div>
          </div>

          <p className="text-center text-xs text-[var(--color-text-secondary)] pt-1">
            {receiptFooter}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Button variant="outline" onClick={handleDownloadPdf} fullWidth>
            <Download className="w-4 h-4" />
            Download PDF
          </Button>
          <Button variant="primary" onClick={handleShare} fullWidth>
            <Share2 className="w-4 h-4" />
            Share Receipt
          </Button>
        </div>
      </div>
    </Modal>
  );
}
