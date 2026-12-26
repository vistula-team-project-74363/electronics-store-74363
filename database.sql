-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Creates the "products" table for Odeinde Electronics Store (student 74363).

create table if not exists public.products (
  id          bigint generated always as identity primary key,
  name        text not null check (length(trim(name)) > 0),
  description text,
  price       numeric(10,2) not null check (price >= 0),
  category    text,
  quantity       integer not null default 0 check (quantity >= 0),
  created_at  timestamptz not null default now()
);

-- The backend uses the project's publishable (anon) key, so allow it to read and change this table.
alter table public.products enable row level security;

drop policy if exists "products read"   on public.products;
drop policy if exists "products insert" on public.products;
drop policy if exists "products update" on public.products;
drop policy if exists "products delete" on public.products;

create policy "products read"   on public.products for select using (true);
create policy "products insert" on public.products for insert with check (true);
create policy "products update" on public.products for update using (true) with check (true);
create policy "products delete" on public.products for delete using (true);

-- Starting data
insert into public.products (name, description, price, category, quantity) values
  ('Wireless Mouse', 'Silent 2.4 GHz mouse with USB receiver', 79.99, 'Accessories', 25),
  ('USB-C Hub 7-in-1', 'HDMI 4K, 3x USB-A, SD card, 100 W charging', 149.00, 'Accessories', 12),
  ('Mechanical Keyboard', 'Full-size keyboard with brown switches', 289.50, 'Keyboards', 8),
  ('27" IPS Monitor', '2560x1440, 75 Hz, adjustable stand', 1099.00, 'Monitors', 5),
  ('Laptop Stand', 'Aluminium, 6 height levels', 119.90, 'Accessories', 18);
