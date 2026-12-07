-- 0003 — Inventory (additive only: one new table, no changes to existing tables)
create table if not exists public.inventory_items (
  id text not null,
  shop_id text not null,
  name text not null,
  sku text,
  stock_pcs integer not null default 0,
  cost_price numeric not null default 0,
  cost_unit text not null default 'piece',
  sale_price numeric not null default 0,
  sale_unit text not null default 'piece',
  low_stock_at integer not null default 0,
  notes text,
  updated_at timestamptz not null default now(),
  primary key (shop_id, id)
);
create index if not exists inventory_items_shop_idx on public.inventory_items (shop_id);
alter table public.inventory_items enable row level security;
drop policy if exists anon_all_inventory_items on public.inventory_items;
create policy anon_all_inventory_items on public.inventory_items for all using (true) with check (true);
