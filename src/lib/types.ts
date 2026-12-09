export type PaymentMethod = "Cash" | "UPI";
export type OrderStatus = "completed" | "cancelled";
export type SessionStatus = "open" | "closed";
export type MovementType = "opening" | "stock_added" | "sale" | "return" | "adjustment";
export type CashAdjustmentType = "cash_added" | "cash_withdrawn";

export interface ProductCategory {
  id: number;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  category_id: number | null;
  category_name?: string;
  selling_price: number;
  image_url: string;
  current_stock: number;
  opening_stock: number;
  low_stock_threshold: number;
  is_active: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
}

export interface CounterSession {
  id: string;
  business_date: string;
  status: SessionStatus;
  opened_at: string;
  closed_at: string | null;
  opening_cash: number;
  actual_closing_cash: number | null;
  expected_closing_cash: number | null;
  cash_difference: number | null;
  opening_notes: string | null;
  closing_notes: string | null;
  original_closing_report_json: string | null;
  has_late_adjustments: number;
  created_by?: string | null;
  created_at: string;
}

export interface SessionSummary {
  session: CounterSession;
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  gross_sales: number;
  total_discounts: number;
  net_sales: number;
  cash_sales: number;
  upi_sales: number;
  cash_refunds: number;
  upi_refunds: number;
  total_refunds: number;
  cash_expenses: number;
  upi_expenses: number;
  total_expenses: number;
  cash_added: number;
  cash_withdrawn: number;
  expected_closing_cash: number;
  actual_closing_cash: number | null;
  cash_difference: number | null;
  reconciliation_status: "open" | "matched" | "short" | "excess";
  late_entries_count: number;
  original_closing_report: Record<string, unknown> | null;
}

export interface OrderItem {
  id: number;
  order_id: string;
  product_id: number;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: string;
  client_request_id: string | null;
  counter_session_id: string;
  business_date: string;
  created_at: string;
  subtotal: number;
  discount: number;
  total: number;
  payment_method: PaymentMethod;
  status: OrderStatus;
  refund_amount: number;
  refund_method: PaymentMethod | null;
  refund_reason: string | null;
  refunded_at: string | null;
  cancelled_at: string | null;
  is_late_entry: number;
  late_entry_reason: string | null;
  notes: string | null;
  created_by?: string | null;
  items?: OrderItem[];
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: string;
  payment_method: PaymentMethod;
  description: string | null;
  receipt_attachment: string | null;
  counter_session_id: string;
  business_date: string;
  created_at: string;
  is_late_entry: number;
  late_entry_reason: string | null;
  created_by?: string | null;
  updated_at: string;
}

export interface InventoryMovement {
  id: number;
  product_id: number;
  product_name: string;
  movement_type: MovementType;
  quantity_change: number;
  stock_before: number;
  stock_after: number;
  reference_id: string | null;
  counter_session_id: string | null;
  business_date: string | null;
  reason: string | null;
  is_late_entry: number;
  created_at: string;
}

export interface CashAdjustment {
  id: string;
  counter_session_id: string;
  business_date: string;
  adjustment_type: CashAdjustmentType;
  amount: number;
  reason: string;
  is_late_entry: number;
  late_entry_reason: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface BusinessSettings {
  id: number;
  business_name: string;
  brand_name: string;
  tagline: string;
  contact_number: string;
  business_address: string;
  currency: string;
  timezone: string;
  date_format: string;
  receipt_footer: string;
  pin_enabled: number;
  pin_hash: string | null;
  updated_at: string;
}

export interface AuditLog {
  id: number;
  entity_type: string;
  entity_id: string;
  action: string;
  details_json: string;
  counter_session_id: string | null;
  business_date: string | null;
  is_late_entry: number;
  reason: string | null;
  created_at: string;
}

export const EXPENSE_CATEGORIES = [
  "Milk Purchase",
  "Khajur Purchase",
  "Sugar & Dry Fruits",
  "Glasses & Packaging",
  "Gas & Electricity",
  "Transportation",
  "Staff Expenses",
  "Maintenance",
  "Other",
] as const;
