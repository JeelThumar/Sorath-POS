-- Run this SQL in your Supabase Project's SQL Editor to enable cloud sync across Jeel & Meet

create table if not exists public.product_categories (
  id bigint primary key,
  name text not null unique,
  sort_order integer not null default 0,
  created_at text not null
);

create table if not exists public.products (
  id bigint primary key,
  name text not null,
  category_id bigint references public.product_categories(id) on delete set null,
  selling_price double precision not null default 0,
  image_url text not null default '/products/khajur-doodh.jpg',
  current_stock integer not null default 0,
  opening_stock integer not null default 0,
  low_stock_threshold integer not null default 5,
  is_active integer not null default 1,
  is_archived integer not null default 0,
  created_at text not null,
  updated_at text not null
);

create table if not exists public.counter_sessions (
  id text primary key,
  business_date text not null,
  status text not null,
  opened_at text not null,
  closed_at text,
  opening_cash double precision not null default 0,
  actual_closing_cash double precision,
  expected_closing_cash double precision,
  cash_difference double precision,
  opening_notes text,
  closing_notes text,
  original_closing_report_json text,
  has_late_adjustments integer not null default 0,
  created_by text default 'Jeel',
  created_at text not null
);

create table if not exists public.orders (
  id text primary key,
  client_request_id text unique,
  counter_session_id text not null references public.counter_sessions(id),
  business_date text not null,
  created_at text not null,
  subtotal double precision not null,
  discount double precision not null default 0,
  total double precision not null,
  payment_method text not null,
  status text not null default 'completed',
  refund_amount double precision not null default 0,
  refund_method text,
  refund_reason text,
  refunded_at text,
  cancelled_at text,
  is_late_entry integer not null default 0,
  late_entry_reason text,
  notes text,
  created_by text default 'Jeel'
);

create table if not exists public.order_items (
  id bigint primary key,
  order_id text not null references public.orders(id) on delete cascade,
  product_id bigint not null,
  product_name text not null,
  unit_price double precision not null,
  quantity integer not null,
  line_total double precision not null
);

create table if not exists public.expenses (
  id text primary key,
  title text not null,
  amount double precision not null,
  category text not null,
  payment_method text not null,
  description text,
  receipt_attachment text,
  counter_session_id text not null references public.counter_sessions(id),
  business_date text not null,
  created_at text not null,
  is_late_entry integer not null default 0,
  late_entry_reason text,
  created_by text default 'Jeel',
  updated_at text not null
);

create table if not exists public.inventory_movements (
  id bigint primary key,
  product_id bigint not null references public.products(id),
  product_name text not null,
  movement_type text not null,
  quantity_change integer not null,
  stock_before integer not null,
  stock_after integer not null,
  reference_id text,
  counter_session_id text,
  business_date text,
  reason text,
  is_late_entry integer not null default 0,
  created_at text not null
);

create table if not exists public.cash_adjustments (
  id text primary key,
  counter_session_id text not null references public.counter_sessions(id),
  business_date text not null,
  adjustment_type text not null,
  amount double precision not null,
  reason text not null,
  is_late_entry integer not null default 0,
  late_entry_reason text,
  created_by text default 'Jeel',
  created_at text not null
);

create table if not exists public.business_settings (
  id integer primary key,
  business_name text not null,
  brand_name text not null,
  tagline text not null,
  contact_number text not null,
  business_address text not null,
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  date_format text not null default 'DD/MM/YYYY',
  receipt_footer text not null,
  pin_enabled integer not null default 0,
  pin_hash text,
  updated_at text not null
);

create table if not exists public.audit_logs (
  id bigint primary key,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  details_json text not null,
  counter_session_id text,
  business_date text,
  is_late_entry integer not null default 0,
  reason text,
  created_by text default 'Jeel',
  created_at text not null
);

-- Enable RLS and grant access for anon/authenticated clients
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;

alter table public.product_categories enable row level security;
alter table public.products enable row level security;
alter table public.counter_sessions enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.expenses enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.cash_adjustments enable row level security;
alter table public.business_settings enable row level security;
alter table public.audit_logs enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'product_categories','products','counter_sessions','orders','order_items',
    'expenses','inventory_movements','cash_adjustments','business_settings','audit_logs'
  ]
  loop
    execute format('drop policy if exists "Allow all" on public.%I', t);
    execute format('create policy "Allow all" on public.%I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;
