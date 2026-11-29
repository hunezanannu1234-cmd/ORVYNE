-- Customer order quantities no longer depend on the catalogue stock field.
-- Orders remain pending for manual supplier fulfilment; this migration does
-- not reserve, decrement, or restore product stock.

begin;

alter table public.orders
  add column if not exists customer_city text;

-- Remove the former stock-checking RPC so clients cannot continue using it.
drop function if exists public.place_cod_order(text, text, text, jsonb);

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
    v_quantities := jsonb_set(
      v_quantities,
      array[v_quantity_key],
      to_jsonb(v_seen_quantity + v_quantity),
      true
    );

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

  update public.orders
  set status = p_status, updated_at = now()
  where id = v_order.id;

  return jsonb_build_object('id', v_order.id, 'status', p_status);
end;
$$;

revoke all on function public.place_cod_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_cod_order(text, text, text, text, jsonb) to anon, authenticated;

revoke all on function public.admin_update_order_status(uuid, text) from public;
grant execute on function public.admin_update_order_status(uuid, text) to authenticated;

commit;
