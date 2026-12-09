import { getDb } from "../db";
import { addDays, getKolkataDateString } from "../datetime";
import {
  computeSessionSummary,
  getActiveSession,
  getLatestSession,
  listSessions,
} from "./sessions";
import { listOrders } from "./orders";
import { listProducts } from "./inventory";

export type DashboardRange = "today" | "yesterday" | "7d" | "month" | "custom";

export interface RangeMetrics {
  total_sales: number;
  total_orders: number;
  total_items_sold: number;
  cancelled_orders: number;
  cash_collection: number;
  upi_collection: number;
  total_expenses: number;
  cash_expenses: number;
  upi_expenses: number;
  total_refunds: number;
  net_sales_after_expenses: number;
}

function computeRangeMetrics(
  db: ReturnType<typeof getDb>,
  startDate: string,
  endDate: string
): RangeMetrics {
  const salesAgg = db
    .prepare(
      `SELECT
        COUNT(*) as total_orders,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_orders,
        COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) as cancelled_orders,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) as total_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'Cash' THEN total ELSE 0 END), 0) as cash_collection,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'UPI' THEN total ELSE 0 END), 0) as upi_collection,
        COALESCE(SUM(refund_amount), 0) as total_refunds
      FROM orders
      WHERE business_date BETWEEN ? AND ?`
    )
    .get(startDate, endDate) as {
    total_orders: number;
    completed_orders: number;
    cancelled_orders: number;
    total_sales: number;
    cash_collection: number;
    upi_collection: number;
    total_refunds: number;
  };

  const itemsAgg = db
    .prepare(
      `SELECT COALESCE(SUM(oi.quantity), 0) as total_items_sold
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.id
       WHERE o.status = 'completed' AND o.business_date BETWEEN ? AND ?`
    )
    .get(startDate, endDate) as { total_items_sold: number };

  const expenseAgg = db
    .prepare(
      `SELECT
        COALESCE(SUM(amount), 0) as total_expenses,
        COALESCE(SUM(CASE WHEN payment_method = 'Cash' THEN amount ELSE 0 END), 0) as cash_expenses,
        COALESCE(SUM(CASE WHEN payment_method = 'UPI' THEN amount ELSE 0 END), 0) as upi_expenses
      FROM expenses
      WHERE business_date BETWEEN ? AND ?`
    )
    .get(startDate, endDate) as {
    total_expenses: number;
    cash_expenses: number;
    upi_expenses: number;
  };

  return {
    total_sales: salesAgg.total_sales,
    total_orders: salesAgg.completed_orders,
    total_items_sold: itemsAgg.total_items_sold,
    cancelled_orders: salesAgg.cancelled_orders,
    cash_collection: salesAgg.cash_collection,
    upi_collection: salesAgg.upi_collection,
    total_expenses: expenseAgg.total_expenses,
    cash_expenses: expenseAgg.cash_expenses,
    upi_expenses: expenseAgg.upi_expenses,
    total_refunds: salesAgg.total_refunds,
    net_sales_after_expenses:
      Number(salesAgg.total_sales) - Number(expenseAgg.total_expenses),
  };
}

export function resolveBusinessDateRange(
  range: DashboardRange,
  customStart?: string,
  customEnd?: string
): { startDate: string; endDate: string; activeBusinessDate: string } {
  const active = getActiveSession();
  const latest = active ?? getLatestSession();
  const todayBusinessDate = latest?.business_date ?? getKolkataDateString();

  if (range === "today") {
    return {
      startDate: todayBusinessDate,
      endDate: todayBusinessDate,
      activeBusinessDate: todayBusinessDate,
    };
  }
  if (range === "yesterday") {
    const y = addDays(todayBusinessDate, -1);
    return { startDate: y, endDate: y, activeBusinessDate: todayBusinessDate };
  }
  if (range === "7d") {
    return {
      startDate: addDays(todayBusinessDate, -6),
      endDate: todayBusinessDate,
      activeBusinessDate: todayBusinessDate,
    };
  }
  if (range === "month") {
    const monthStart = `${todayBusinessDate.slice(0, 7)}-01`;
    return {
      startDate: monthStart,
      endDate: todayBusinessDate,
      activeBusinessDate: todayBusinessDate,
    };
  }
  return {
    startDate: customStart || todayBusinessDate,
    endDate: customEnd || todayBusinessDate,
    activeBusinessDate: todayBusinessDate,
  };
}

export function getDashboardData(params: {
  range?: DashboardRange;
  startDate?: string;
  endDate?: string;
}) {
  const db = getDb();
  const range = params.range ?? "today";
  const { startDate, endDate, activeBusinessDate } = resolveBusinessDateRange(
    range,
    params.startDate,
    params.endDate
  );

  const primaryMetrics = computeRangeMetrics(db, startDate, endDate);
  const todayMetrics = computeRangeMetrics(
    db,
    activeBusinessDate,
    activeBusinessDate
  );
  const monthStart = `${activeBusinessDate.slice(0, 7)}-01`;
  const monthMetrics = computeRangeMetrics(db, monthStart, activeBusinessDate);

  const trendRows = db
    .prepare(
      `SELECT
        business_date,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as order_count,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END), 0) as sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'Cash' THEN total ELSE 0 END), 0) as cash_sales,
        COALESCE(SUM(CASE WHEN status = 'completed' AND payment_method = 'UPI' THEN total ELSE 0 END), 0) as upi_sales
      FROM orders
      WHERE business_date BETWEEN ? AND ?
      GROUP BY business_date
      ORDER BY business_date ASC`
    )
    .all(startDate, endDate) as Array<{
    business_date: string;
    order_count: number;
    sales: number;
    cash_sales: number;
    upi_sales: number;
  }>;

  const productSales = db
    .prepare(
      `SELECT
        oi.product_id,
        oi.product_name,
        COALESCE(SUM(oi.quantity), 0) as qty_sold,
        COALESCE(SUM(oi.line_total), 0) as revenue
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'completed' AND o.business_date BETWEEN ? AND ?
      GROUP BY oi.product_id, oi.product_name
      ORDER BY qty_sold DESC, revenue DESC`
    )
    .all(startDate, endDate) as Array<{
    product_id: number;
    product_name: string;
    qty_sold: number;
    revenue: number;
  }>;

  const allProducts = listProducts(false);
  const lowStockAlerts = allProducts.filter(
    (p) => p.current_stock <= p.low_stock_threshold
  );

  const recentOrders = listOrders({ startDate, endDate, limit: 8 });
  const activeSession = getActiveSession();
  const latestSession = activeSession ?? getLatestSession();
  const currentSessionSummary = latestSession
    ? computeSessionSummary(latestSession.id)
    : null;

  const forecastAgg = db
    .prepare(
      `SELECT
        COUNT(*) as days_count,
        COALESCE(AVG(daily_sales), 0) as avg_daily_sales
       FROM (
         SELECT business_date, SUM(total) as daily_sales
         FROM orders
         WHERE status = 'completed'
         GROUP BY business_date
         ORDER BY business_date DESC
         LIMIT 14
       )`
    )
    .get() as { days_count: number; avg_daily_sales: number };

  const avgDailySales = Math.round(Number(forecastAgg.avg_daily_sales || 0));
  const projectedMonthlySales = avgDailySales * 30;

  return {
    range,
    startDate,
    endDate,
    activeBusinessDate,
    metrics: {
      ...primaryMetrics,
      avg_daily_sales: avgDailySales,
      projected_monthly_sales: projectedMonthlySales,
      forecast_days_count: forecastAgg.days_count,
    },
    todayMetrics,
    monthMetrics,
    trend: trendRows,
    productSales,
    lowStockAlerts,
    recentOrders,
    currentSessionSummary,
  };
}

export function getReportsData(params: { startDate?: string; endDate?: string }) {
  const db = getDb();
  const active = getActiveSession();
  const latest = active ?? getLatestSession();
  const defaultDate = latest?.business_date ?? getKolkataDateString();
  const startDate = params.startDate || addDays(defaultDate, -29);
  const endDate = params.endDate || defaultDate;

  const dashboard = getDashboardData({
    range: "custom",
    startDate,
    endDate,
  });

  const expenseByCategory = db
    .prepare(
      `SELECT
        category,
        COUNT(*) as count,
        COALESCE(SUM(amount), 0) as total,
        COALESCE(SUM(CASE WHEN payment_method = 'Cash' THEN amount ELSE 0 END), 0) as cash_total,
        COALESCE(SUM(CASE WHEN payment_method = 'UPI' THEN amount ELSE 0 END), 0) as upi_total
      FROM expenses
      WHERE business_date BETWEEN ? AND ?
      GROUP BY category
      ORDER BY total DESC`
    )
    .all(startDate, endDate) as Array<{
    category: string;
    count: number;
    total: number;
    cash_total: number;
    upi_total: number;
  }>;

  const dailyExpenses = db
    .prepare(
      `SELECT
        business_date,
        COALESCE(SUM(amount), 0) as total,
        COALESCE(SUM(CASE WHEN payment_method = 'Cash' THEN amount ELSE 0 END), 0) as cash_total,
        COALESCE(SUM(CASE WHEN payment_method = 'UPI' THEN amount ELSE 0 END), 0) as upi_total
      FROM expenses
      WHERE business_date BETWEEN ? AND ?
      GROUP BY business_date
      ORDER BY business_date DESC`
    )
    .all(startDate, endDate) as Array<{
    business_date: string;
    total: number;
    cash_total: number;
    upi_total: number;
  }>;

  const sessions = listSessions(undefined, 50)
    .filter((s) => s.business_date >= startDate && s.business_date <= endDate)
    .map((s) => computeSessionSummary(s.id));

  return {
    startDate,
    endDate,
    summary: dashboard.metrics,
    trend: dashboard.trend,
    productSales: dashboard.productSales,
    expenseByCategory,
    dailyExpenses,
    sessions,
  };
}
