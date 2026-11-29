-- ORVYNE admin settings/content, with admin-only writes and a safe public read
-- function. Existing orders and order_items are preserved.

begin;

create table if not exists public.store_settings (
  id boolean primary key default true check (id is true),
  store_name text not null default 'ORVYNE',
  logo_path text,
  store_description text not null default 'Jewellery by ORVYNE.',
  contact_phone text,
  contact_email text,
  facebook_url text,
  instagram_url text,
  delivery_charge numeric(12,2) not null default 0 check (delivery_charge >= 0),
  payment_method text not null default 'Cash on Delivery' check (payment_method = 'Cash on Delivery'),
  currency text not null default 'PKR' check (currency = 'PKR'),
  announcement text,
  story_heading text not null default 'Timeless elegance, simply.',
  story_text text not null default 'At ORVYNE, we believe jewellery can be both quietly simple and enduring in style. Our point of view is guided by timeless elegance, thoughtful restraint, and an appreciation for details that speak softly. It is a way of seeing adornment as personal expression, shaped by clarity rather than excess.',
  design_heading text not null default 'Elegance in Every Detail',
  design_supporting_heading text not null default 'A Timeless Touch',
  design_description text not null default 'Thoughtfully presented jewellery that brings simplicity and elegance together. Discover a design that complements your personal style.',
  specifications_intro text not null default 'A four-leaf clover-inspired design with delicate heart details, available in golden and silver finishes.',
  faqs jsonb not null default '[{"question":"Is the necklace available in silver?","answer":"Yes, the necklace is currently available in Silver."},{"question":"Is this necklace suitable for everyday wear?","answer":"Its elegant and simple design can complement both everyday outfits and special occasions."},{"question":"How do I place an order?","answer":"Choose your preferred quantity, add the necklace to your cart and complete the checkout process with your details."}]'::jsonb check (jsonb_typeof(faqs) = 'array'),
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id) values (true) on conflict (id) do nothing;

alter table public.store_settings enable row level security;
revoke all on public.store_settings from anon;
grant select, insert, update on public.store_settings to authenticated;

drop policy if exists "orvyne admins manage store settings" on public.store_settings;
create policy "orvyne admins manage store settings"
  on public.store_settings for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- The product-images bucket is already used by Product Management. This policy
-- adds admin-only uploads for the store-brand path without changing existing
-- product image policies or granting delete access.
drop policy if exists "orvyne admins upload store logos" on storage.objects;
create policy "orvyne admins upload store logos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and name like 'products/store-brand/%'
    and public.is_admin()
  );

alter table public.orders
  add column if not exists delivery_charge numeric(12,2) not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.orders'::regclass and conname = 'orders_delivery_charge_nonnegative'
  ) then
    alter table public.orders add constraint orders_delivery_charge_nonnegative check (delivery_charge >= 0);
  end if;
end
$$;

create or replace function public.get_storefront_settings()
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object(
    'store_name', s.store_name,
    'logo_path', s.logo_path,
    'store_description', s.store_description,
    'contact_phone', s.contact_phone,
    'contact_email', s.contact_email,
    'facebook_url', s.facebook_url,
    'instagram_url', s.instagram_url,
    'delivery_charge', s.delivery_charge,
    'payment_method', s.payment_method,
    'currency', s.currency,
    'announcement', s.announcement,
    'story_heading', s.story_heading,
    'story_text', s.story_text,
    'design_heading', s.design_heading,
    'design_supporting_heading', s.design_supporting_heading,
    'design_description', s.design_description,
    'specifications_intro', s.specifications_intro,
    'faqs', s.faqs
  )
  from public.store_settings s
  where s.id is true
  limit 1;
$$;

revoke all on function public.get_storefront_settings() from public;
grant execute on function public.get_storefront_settings() to anon, authenticated;

create or replace function public.get_admin_dashboard_metrics()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_total_orders bigint;
  v_pending_orders bigint;
  v_completed_orders bigint;
  v_total_sales numeric(14,2);
begin
  if coalesce(public.is_admin(), false) is not true then
    raise exception using errcode = '42501', message = 'ADMIN_REQUIRED';
  end if;

  select count(*),
         count(*) filter (where status = 'Pending'),
         count(*) filter (where status = 'Delivered'),
         coalesce(sum(total) filter (where status = 'Delivered'), 0)
    into v_total_orders, v_pending_orders, v_completed_orders, v_total_sales
  from public.orders;

  return jsonb_build_object(
    'total_orders', v_total_orders,
    'pending_orders', v_pending_orders,
    'completed_orders', v_completed_orders,
    'total_sales', v_total_sales
  );
end;
$$;

revoke all on function public.get_admin_dashboard_metrics() from public;
grant execute on function public.get_admin_dashboard_metrics() to authenticated;

-- The signature and validation contract remain compatible with the existing
-- storefront API. Price and delivery totals are calculated from database data.
create or replace function public.place_cod_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_city text,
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
  v_product record;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_variant text;
  v_quantity_key text;
  v_seen_quantity integer;
  v_quantities jsonb := '{}'::jsonb;
  v_variants jsonb;
  v_images jsonb;
  v_first_image jsonb;
  v_image_path text;
  v_item_count integer := 0;
  v_subtotal numeric(12,2) := 0;
  v_delivery_charge numeric(12,2) := 0;
  v_line_total numeric(12,2);
  v_phone text := btrim(coalesce(p_customer_phone, ''));
  v_name text := btrim(coalesce(p_customer_name, ''));
  v_city text := btrim(coalesce(p_customer_city, ''));
  v_address text := btrim(coalesce(p_delivery_address, ''));
begin
  if char_length(v_name) < 2 or char_length(v_name) > 180 then
    raise exception using errcode = 'P0001', message = 'INVALID_CUSTOMER_NAME';
  end if;
  if char_length(regexp_replace(v_phone, '[^0-9]', '', 'g')) not between 7 and 18 then
    raise exception using errcode = 'P0001', message = 'INVALID_PHONE';
  end if;
  if char_length(v_city) < 2 or char_length(v_city) > 120 then
    raise exception using errcode = 'P0001', message = 'INVALID_CITY';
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

  select coalesce(s.delivery_charge, 0)
    into v_delivery_charge
  from public.store_settings s
  where s.id is true;
  v_delivery_charge := coalesce(v_delivery_charge, 0);

  insert into public.orders (customer_name, customer_phone, customer_city, delivery_address, status)
  values (v_name, v_phone, v_city, v_address, 'Pending')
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

    if v_product_id is null or v_quantity is null or v_quantity < 1 or v_quantity > 5 then
      raise exception using errcode = 'P0001', message = 'INVALID_CART_ITEM';
    end if;

    v_variant := nullif(btrim(coalesce(v_item->>'variant', '')), '');
    v_quantity_key := v_product_id::text || ':' || coalesce(v_variant, '');
    v_seen_quantity := coalesce((v_quantities->>v_quantity_key)::integer, 0);
    if v_seen_quantity + v_quantity > 5 then
      raise exception using errcode = 'P0001', message = 'INVALID_CART_ITEM';
    end if;
    v_quantities := jsonb_set(v_quantities, array[v_quantity_key], to_jsonb(v_seen_quantity + v_quantity), true);

    select p.id, p.title, p.price, p.variants, p.images
      into v_product
    from public.products p
    where p.id = v_product_id and p.is_published is true;
    if not found then
      raise exception using errcode = 'P0001', message = 'PRODUCT_UNAVAILABLE';
    end if;
    if v_product.price is null or v_product.price < 0 then
      raise exception using errcode = 'P0001', message = 'PRODUCT_PRICE_UNAVAILABLE';
    end if;

    v_variants := coalesce(to_jsonb(v_product.variants), '[]'::jsonb);
    if jsonb_typeof(v_variants) = 'string' then
      begin v_variants := (v_variants #>> '{}')::jsonb;
      exception when others then v_variants := '[]'::jsonb; end;
    end if;
    if jsonb_typeof(v_variants) <> 'array' then v_variants := '[]'::jsonb; end if;
    if jsonb_array_length(v_variants) > 0 then
      if v_variant is null or not exists (
        select 1 from jsonb_array_elements(v_variants) as variant_value(value)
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
      begin v_images := (v_images #>> '{}')::jsonb;
      exception when others then v_images := '[]'::jsonb; end;
    end if;
    if jsonb_typeof(v_images) = 'array' and jsonb_array_length(v_images) > 0 then
      v_first_image := v_images->0;
      if jsonb_typeof(v_first_image) = 'string' then
        v_image_path := v_first_image #>> '{}';
      elsif jsonb_typeof(v_first_image) = 'object' then
        v_image_path := coalesce(v_first_image->>'path', v_first_image->>'url', v_first_image->>'src');
      end if;
    end if;

    insert into public.order_items (order_id, product_id, product_title, image_path, variant, unit_price, quantity, line_total)
    values (v_order.id, v_product.id, v_product.title, v_image_path, v_variant, v_product.price, v_quantity, v_line_total);
  end loop;

  update public.orders
    set subtotal = v_subtotal,
        delivery_charge = v_delivery_charge,
        total = v_subtotal + v_delivery_charge,
        updated_at = now()
  where id = v_order.id
  returning * into v_order;

  return jsonb_build_object(
    'order_number', v_order.order_number,
    'subtotal', v_order.subtotal,
    'delivery_charge', v_order.delivery_charge,
    'total', v_order.total,
    'payment_method', v_order.payment_method
  );
end;
$$;

revoke all on function public.place_cod_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_cod_order(text, text, text, text, jsonb) to anon, authenticated;

commit;
