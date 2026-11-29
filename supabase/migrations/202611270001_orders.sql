-- ORVYNE COD orders. Apply this migration in the Supabase SQL Editor.
-- It intentionally stores no supplier, cost, profit, or external fulfilment data.

begin;

do $$
begin
  if to_regclass('public.products') is null then
    raise exception 'The existing public.products table is required before applying this migration.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'id' and data_type = 'uuid'
  ) then
    raise exception 'Expected public.products.id to be UUID. Adjust the order_items product_id type to match the existing schema.';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'title'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'price'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'stock'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'variants'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'images'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'is_published'
  ) then
    raise exception 'The products table is missing one or more expected catalogue columns.';
  end if;

  if to_regprocedure('public.is_admin()') is null then
    raise exception 'The existing public.is_admin() authorization function is required before applying this migration.';
  end if;
end
$$;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('ORV-' || upper(replace(gen_random_uuid()::text, '-', ''))),
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  payment_method text not null default 'Cash on Delivery' check (payment_method = 'Cash on Delivery'),
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled')),
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  image_path text,
  variant text,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists order_items_order_id_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.orders, public.order_items from anon;
grant select on public.orders, public.order_items to authenticated;

drop policy if exists "orvyne admins read orders" on public.orders;
create policy "orvyne admins read orders"
  on public.orders for select to authenticated
  using (public.is_admin());

drop policy if exists "orvyne admins read order items" on public.order_items;
create policy "orvyne admins read order items"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders
      where orders.id = order_items.order_id and public.is_admin()
    )
  );

-- Storefront access is limited to published catalogue rows. Existing admin CRUD
-- is retained through the same is_admin() authorization already used by the app.
alter table public.products enable row level security;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "orvyne public reads published products" on public.products;
create policy "orvyne public reads published products"
  on public.products for select to anon, authenticated
  using (is_published is true);

drop policy if exists "orvyne anonymous catalogue restriction" on public.products;
create policy "orvyne anonymous catalogue restriction"
  on public.products as restrictive for select to anon
  using (is_published is true);

drop policy if exists "orvyne authenticated catalogue restriction" on public.products;
create policy "orvyne authenticated catalogue restriction"
  on public.products as restrictive for select to authenticated
  using (is_published is true or public.is_admin());

drop policy if exists "orvyne admins manage products" on public.products;
create policy "orvyne admins manage products"
  on public.products for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.place_cod_order(
  p_customer_name text,
  p_customer_phone text,
  p_delivery_address text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_product public.products%rowtype;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_variant text;
  v_variants jsonb;
  v_images jsonb;
  v_first_image jsonb;
  v_image_path text;
  v_item_count integer := 0;
  v_subtotal numeric(12,2) := 0;
  v_line_total numeric(12,2);
  v_phone text := btrim(coalesce(p_customer_phone, ''));
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_address text := btrim(coalesce(p_delivery_address, ''));
begin
  if char_length(v_name) < 2 or char_length(v_name) > 180 then
    raise exception using errcode = 'P0001', message = 'INVALID_CUSTOMER_NAME';
  end if;

  if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 7 and 18 then
    raise exception using errcode = 'P0001', message = 'INVALID_PHONE';
  end if;

  if char_length(v_address) < 8 or char_length(v_address) > 1200 then
    raise exception using errcode = 'P0001', message = 'INVALID_ADDRESS';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'INVALID_CART';
  end if;
  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 25 then
    raise exception using errcode = 'P0001', message = 'INVALID_CART';
  end if;

  insert into public.orders (customer_name, customer_phone, delivery_address)
  values (v_name, v_phone, v_address)
  returning * into v_order;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_item_count := v_item_count + 1;
    begin
      v_product_id := nullif(v_item->>'product_id', '')::uuid;
      v_quantity := nullif(v_item->>'quantity', '')::integer;
    exception when others then
      raise exception using errcode = 'P0001', message = 'INVALID_CART_ITEM';
    end;

    if v_product_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 99 then
      raise exception using errcode = 'P0001', message = 'INVALID_CART_ITEM';
    end if;

    v_variant := nullif(btrim(coalesce(v_item->>'variant', '')), '');

    select * into v_product
    from public.products p
    where p.id = v_product_id and p.is_published is true
    for update;

    if not found then
      raise exception using errcode = 'P0001', message = 'PRODUCT_UNAVAILABLE';
    end if;

    if v_product.price is null or v_product.price < 0 then
      raise exception using errcode = 'P0001', message = 'PRODUCT_PRICE_UNAVAILABLE';
    end if;

    if v_product.stock is null or v_product.stock < v_quantity then
      raise exception using errcode = 'P0001', message = 'INSUFFICIENT_STOCK';
    end if;

    v_variants := coalesce(to_jsonb(v_product.variants), '[]'::jsonb);
    if jsonb_typeof(v_variants) = 'string' then
      begin
        v_variants := (v_variants #>> '{}')::jsonb;
      exception when others then
        v_variants := '[]'::jsonb;
      end;
    end if;
    if jsonb_typeof(v_variants) <> 'array' then
      v_variants := '[]'::jsonb;
    end if;

    if jsonb_array_length(v_variants) > 0 then
      if v_variant is null or not exists (
        select 1
        from jsonb_array_elements(v_variants) as variant_value(value)
        where coalesce(variant_value.value->>'label', variant_value.value #>> '{}') = v_variant
      ) then
        raise exception using errcode = 'P0001', message = 'INVALID_VARIANT';
      end if;
    elsif v_variant is not null then
      raise exception using errcode = 'P0001', message = 'INVALID_VARIANT';
    end if;

    v_line_total := round(v_product.price::numeric * v_quantity, 2);
    v_subtotal := v_subtotal + v_line_total;

    v_images := coalesce(to_jsonb(v_product.images), '[]'::jsonb);
    v_image_path := null;
    if jsonb_typeof(v_images) = 'string' then
      begin
        v_images := (v_images #>> '{}')::jsonb;
      exception when others then
        v_images := '[]'::jsonb;
      end;
    end if;
    if jsonb_typeof(v_images) = 'array' and jsonb_array_length(v_images) > 0 then
      v_first_image := v_images->0;
      if jsonb_typeof(v_first_image) = 'string' then
        v_image_path := v_first_image #>> '{}';
      elsif jsonb_typeof(v_first_image) = 'object' then
        v_image_path := coalesce(v_first_image->>'path', v_first_image->>'url', v_first_image->>'src');
      end if;
    end if;

    insert into public.order_items (
      order_id, product_id, product_title, image_path, variant, unit_price, quantity, line_total
    ) values (
      v_order.id, v_product.id, v_product.title, v_image_path, v_variant,
      v_product.price, v_quantity, v_line_total
    );

    update public.products
    set stock = stock - v_quantity
    where id = v_product.id;
  end loop;

  update public.orders
  set subtotal = v_subtotal, total = v_subtotal, updated_at = now()
  where id = v_order.id
  returning * into v_order;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'total', v_order.total,
    'payment_method', v_order.payment_method
  );
end;
$$;

create or replace function public.get_order_confirmation(p_order_number text)
returns jsonb
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'created_at', o.created_at,
    'status', o.status,
    'payment_method', o.payment_method,
    'subtotal', o.subtotal,
    'total', o.total,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_title', oi.product_title,
        'variant', oi.variant,
        'unit_price', oi.unit_price,
        'quantity', oi.quantity,
        'line_total', oi.line_total
      ) order by oi.created_at, oi.id)
      from public.order_items oi where oi.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.order_number = p_order_number
    and p_order_number ~ '^ORV-[A-F0-9]{32}$'
  limit 1;
$$;

create or replace function public.admin_update_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
begin
  if coalesce(public.is_admin(), false) is not true then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;

  if p_status not in ('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled') then
    raise exception using errcode = 'P0001', message = 'INVALID_ORDER_STATUS';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'ORDER_NOT_FOUND';
  end if;

  if v_order.status = 'Cancelled' and p_status <> 'Cancelled' then
    raise exception using errcode = 'P0001', message = 'CANCELLED_ORDER_CANNOT_BE_REOPENED';
  end if;

  if v_order.status <> 'Cancelled' and p_status = 'Cancelled' then
    update public.products p
    set stock = p.stock + oi.quantity
    from public.order_items oi
    where oi.order_id = v_order.id and oi.product_id = p.id;
  end if;

  update public.orders
  set status = p_status, updated_at = now()
  where id = v_order.id;

  return jsonb_build_object('id', v_order.id, 'status', p_status);
end;
$$;

revoke all on function public.place_cod_order(text, text, text, jsonb) from public;
grant execute on function public.place_cod_order(text, text, text, jsonb) to anon, authenticated;

revoke all on function public.get_order_confirmation(text) from public;
grant execute on function public.get_order_confirmation(text) to anon, authenticated;

revoke all on function public.admin_update_order_status(uuid, text) from public;
grant execute on function public.admin_update_order_status(uuid, text) to authenticated;

commit;
