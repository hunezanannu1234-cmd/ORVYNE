-- ORVYNE product pricing display and storefront counters.
-- Additive migration only: preserves all existing product data, orders,
-- order_items, customer_reviews, authentication, and RLS policies.
-- Apply manually in the Supabase SQL Editor.

begin;

do $$
begin
  if to_regclass('public.products') is null then
    raise exception 'The existing public.products table is required before applying this migration.';
  end if;
end
$$;

alter table public.products
  add column if not exists display_stock integer not null default 69,
  add column if not exists sold_count integer not null default 300;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.products'::regclass
      and conname = 'products_display_stock_nonnegative'
  ) then
    alter table public.products
      add constraint products_display_stock_nonnegative check (display_stock >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.products'::regclass
      and conname = 'products_sold_count_nonnegative'
  ) then
    alter table public.products
      add constraint products_sold_count_nonnegative check (sold_count >= 0);
  end if;
end
$$;

commit;

