import * as XLSX from "xlsx";
import {
  formatBusinessDate,
  formatDateTimeIST,
  getKolkataDateString,
} from "./datetime";
import type { Expense, Order } from "./types";

function downloadWorkbook(
  rows: Record<string, string | number>[],
  sheetName: string,
  filename: string
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, filename);
}

export function exportOrdersToExcel(orders: Order[]) {
  const rows = orders.map((o) => {
    const itemsList = (o.items ?? [])
      .map((i) => `${i.product_name} x${i.quantity}`)
      .join(", ");
    const totalQty = (o.items ?? []).reduce((sum, i) => sum + i.quantity, 0);

    return {
      "Order ID": o.id,
      "Business Date": formatBusinessDate(o.business_date),
      "Date & Time (IST)": formatDateTimeIST(o.created_at),
      "Counter Session": o.counter_session_id,
      Items: itemsList,
      "Total Qty": totalQty,
      "Subtotal (₹)": o.subtotal,
      "Discount (₹)": o.discount,
      "Total (₹)": o.total,
      "Payment Method": o.payment_method,
      Status: o.status,
      Complimentary:
        o.total === 0 && (o.subtotal > 0 || o.notes?.toLowerCase().includes("free"))
          ? "Yes"
          : "No",
      "Refund (₹)": o.refund_amount,
      "Late Entry": o.is_late_entry === 1 ? "Yes" : "No",
      "Late Entry Reason": o.late_entry_reason ?? "",
      Notes: o.notes ?? "",
      "Added By": o.created_by ?? "",
    };
  });

  downloadWorkbook(
    rows,
    "Orders",
    `sorath-orders-${getKolkataDateString()}.xlsx`
  );
}

export function exportExpensesToExcel(expenses: Expense[]) {
  const rows = expenses.map((e) => ({
    "Expense ID": e.id,
    "Business Date": formatBusinessDate(e.business_date),
    "Date & Time (IST)": formatDateTimeIST(e.created_at),
    Title: e.title,
    Category: e.category,
    "Amount (₹)": e.amount,
    "Payment Method": e.payment_method,
    Description: e.description ?? "",
    "Counter Session": e.counter_session_id,
    "Late Entry": e.is_late_entry === 1 ? "Yes" : "No",
    "Late Entry Reason": e.late_entry_reason ?? "",
    "Added By": e.created_by ?? "",
  }));

  downloadWorkbook(
    rows,
    "Expenses",
    `sorath-expenses-${getKolkataDateString()}.xlsx`
  );
}
