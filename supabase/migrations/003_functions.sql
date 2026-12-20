-- ============================================================================
-- PresUniv Store - Migration 003: Transactional RPC Functions
-- Execute after 002_rls_and_storage.sql in Supabase SQL Editor.
-- ============================================================================

-- Generate a readable unique order reference like PU-2612-8A4F
create or replace function public.generate_order_reference()
returns text
language plpgsql
as $$
declare
  v_ref text;
  v_exists boolean;
begin
  loop
    v_ref := 'PU-' || to_char(now(), 'YYMM') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    select exists (select 1 from public.orders where order_reference = v_ref) into v_exists;
    exit when not v_exists;
  end loop;
  return v_ref;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. CLAIM VOUCHER (customer-safe)
-- ----------------------------------------------------------------------------
create or replace function public.claim_voucher(p_voucher_id uuid)
returns public.user_vouchers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_voucher public.vouchers;
  v_result public.user_vouchers;
begin
  if v_user_id is null then
    raise exception 'Please sign in to claim a voucher.';
  end if;

  select * into v_voucher
  from public.vouchers
  where id = p_voucher_id and is_active = true
  for update;

  if v_voucher.id is null then
    raise exception 'This voucher is no longer available.';
  end if;

  if v_voucher.expires_at is not null and v_voucher.expires_at < now() then
    raise exception 'This voucher has expired.';
  end if;

  if v_voucher.usage_limit is not null and v_voucher.used_count >= v_voucher.usage_limit then
    raise exception 'This voucher has reached its usage limit.';
  end if;

  insert into public.user_vouchers (user_id, voucher_id, status)
  values (v_user_id, p_voucher_id, 'claimed')
  on conflict (user_id, voucher_id) do update
    set status = public.user_vouchers.status
  returning * into v_result;

  return v_result;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. CREATE ORDER (atomic transaction with server-side price, stock & voucher validation)
--
-- p_items JSONB format:
--   [{ "product_id": "uuid", "variant_id": "uuid|null", "selected_size": "M", "selected_color": "Navy", "quantity": 1 }]
-- ----------------------------------------------------------------------------
create or replace function public.create_order(
  p_items jsonb,
  p_fulfillment_method text,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_address text default null,
  p_customer_notes text default null,
  p_voucher_code text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_product public.products;
  v_variant public.product_variants;
  v_qty integer;
  v_size text;
  v_color text;
  v_subtotal integer := 0;
  v_discount integer := 0;
  v_shipping_fee integer := 0;
  v_total integer := 0;
  v_settings public.store_settings;
  v_voucher public.vouchers;
  v_user_voucher public.user_vouchers;
  v_order public.orders;
  v_order_ref text;
  v_delivery_fee integer := 15000;
begin
  if v_user_id is null then
    raise exception 'You must be logged in to place an order.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty.';
  end if;

  if p_fulfillment_method not in ('pickup', 'delivery') then
    raise exception 'Invalid fulfillment method.';
  end if;

  if length(trim(coalesce(p_customer_name, ''))) < 2 then
    raise exception 'Please provide your full name.';
  end if;

  if position('@' in trim(coalesce(p_customer_email, ''))) = 0 then
    raise exception 'Please provide a valid email address.';
  end if;

  if length(trim(coalesce(p_customer_phone, ''))) < 7 then
    raise exception 'Please provide a valid phone number.';
  end if;

  if p_fulfillment_method = 'delivery' and length(trim(coalesce(p_shipping_address, ''))) < 8 then
    raise exception 'Please provide a complete delivery address.';
  end if;

  select * into v_settings from public.store_settings where id = 1;
  if v_settings.id is not null then
    v_delivery_fee := v_settings.delivery_fee_flat;
  end if;

  if p_fulfillment_method = 'delivery' then
    v_shipping_fee := v_delivery_fee;
  else
    v_shipping_fee := 0;
  end if;

  -- First pass: validate items, lock rows, compute authoritative subtotal
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'quantity')::integer, 0);
    if v_qty <= 0 or v_qty > 99 then
      raise exception 'Invalid item quantity.';
    end if;

    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')::uuid
      and is_active = true
    for update;

    if v_product.id is null then
      raise exception 'One or more products in your cart are no longer available.';
    end if;

    v_variant := null;
    if nullif(v_item ->> 'variant_id', '') is not null then
      select * into v_variant
      from public.product_variants
      where id = (v_item ->> 'variant_id')::uuid
        and product_id = v_product.id
        and is_active = true
      for update;

      if v_variant.id is null then
        raise exception 'Selected variant for % is no longer available.', v_product.name;
      end if;

      if v_variant.stock_quantity < v_qty then
        raise exception 'Insufficient stock for % (% / %). Only % left.',
          v_product.name, v_variant.size, v_variant.color, v_variant.stock_quantity;
      end if;
    else
      if v_product.stock_quantity < v_qty then
        raise exception 'Insufficient stock for %. Only % left.', v_product.name, v_product.stock_quantity;
      end if;
    end if;

    v_subtotal := v_subtotal + (v_product.price * v_qty);
  end loop;

  -- Voucher validation (authoritative backend calculation)
  if nullif(trim(coalesce(p_voucher_code, '')), '') is not null then
    select * into v_voucher
    from public.vouchers
    where upper(code) = upper(trim(p_voucher_code))
      and is_active = true
    for update;

    if v_voucher.id is null then
      raise exception 'Voucher code "%" is invalid or inactive.', trim(p_voucher_code);
    end if;

    if v_voucher.expires_at is not null and v_voucher.expires_at < now() then
      raise exception 'Voucher "%" has expired.', v_voucher.code;
    end if;

    if v_voucher.usage_limit is not null and v_voucher.used_count >= v_voucher.usage_limit then
      raise exception 'Voucher "%" has reached its usage limit.', v_voucher.code;
    end if;

    if v_subtotal < v_voucher.min_purchase then
      raise exception 'Minimum purchase for voucher "%" is Rp%.', v_voucher.code, v_voucher.min_purchase;
    end if;

    select * into v_user_voucher
    from public.user_vouchers
    where user_id = v_user_id and voucher_id = v_voucher.id
    for update;

    if v_user_voucher.id is not null and v_user_voucher.status = 'used' then
      raise exception 'You have already redeemed voucher "%".', v_voucher.code;
    end if;

    if v_voucher.discount_type = 'percentage' then
      v_discount := round(v_subtotal * (v_voucher.discount_value::numeric / 100.0))::integer;
      if v_voucher.max_discount is not null and v_discount > v_voucher.max_discount then
        v_discount := v_voucher.max_discount;
      end if;
    elsif v_voucher.discount_type = 'fixed' then
      v_discount := least(v_voucher.discount_value, v_subtotal);
    elsif v_voucher.discount_type = 'free_shipping' then
      v_discount := v_shipping_fee;
    end if;
  end if;

  v_total := greatest(0, v_subtotal + v_shipping_fee - v_discount);
  v_order_ref := public.generate_order_reference();

  insert into public.orders (
    user_id,
    order_reference,
    subtotal,
    discount_amount,
    shipping_fee,
    total_amount,
    voucher_id,
    voucher_code_snapshot,
    fulfillment_method,
    customer_name,
    customer_email,
    customer_phone,
    shipping_address,
    customer_notes,
    payment_method,
    payment_status,
    order_status
  )
  values (
    v_user_id,
    v_order_ref,
    v_subtotal,
    v_discount,
    v_shipping_fee,
    v_total,
    v_voucher.id,
    v_voucher.code,
    p_fulfillment_method,
    trim(p_customer_name),
    trim(p_customer_email),
    trim(p_customer_phone),
    case when p_fulfillment_method = 'delivery' then trim(p_shipping_address) else null end,
    nullif(trim(coalesce(p_customer_notes, '')), ''),
    'bank_transfer',
    'unpaid',
    'pending'
  )
  returning * into v_order;

  -- Second pass: insert snapshots and decrement inventory
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    v_size := coalesce(nullif(v_item ->> 'selected_size', ''), 'One size');
    v_color := coalesce(nullif(v_item ->> 'selected_color', ''), 'Default');

    select * into v_product from public.products where id = (v_item ->> 'product_id')::uuid;

    v_variant := null;
    if nullif(v_item ->> 'variant_id', '') is not null then
      select * into v_variant from public.product_variants where id = (v_item ->> 'variant_id')::uuid;
      update public.product_variants
      set stock_quantity = stock_quantity - v_qty
      where id = v_variant.id;
    end if;

    update public.products
    set
      stock_quantity = greatest(0, stock_quantity - v_qty),
      popularity_score = popularity_score + v_qty
    where id = v_product.id;

    insert into public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name_snapshot,
      selected_size,
      selected_color,
      quantity,
      unit_price,
      total_price,
      image_url_snapshot,
      image_crop_snapshot
    )
    values (
      v_order.id,
      v_product.id,
      v_variant.id,
      v_product.name,
      coalesce(v_variant.size, v_size),
      coalesce(v_variant.color, v_color),
      v_qty,
      v_product.price,
      v_product.price * v_qty,
      v_product.image_url,
      v_product.image_crop
    );
  end loop;

  -- Mark voucher redeemed
  if v_voucher.id is not null then
    update public.vouchers
    set used_count = used_count + 1
    where id = v_voucher.id;

    insert into public.user_vouchers (user_id, voucher_id, status, used_at, order_id)
    values (v_user_id, v_voucher.id, 'used', now(), v_order.id)
    on conflict (user_id, voucher_id) do update
      set status = 'used',
          used_at = now(),
          order_id = v_order.id;
  end if;

  -- Clear user's persistent cart
  delete from public.cart_items where user_id = v_user_id;

  -- Create customer notification
  insert into public.notifications (user_id, title, message, type, related_entity_type, related_entity_id)
  values (
    v_user_id,
    'Order placed: ' || v_order_ref,
    'Your order has been saved. Please complete your bank transfer and upload your payment proof for verification.',
    'orders',
    'order',
    v_order.id::text
  );

  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. SUBMIT PAYMENT PROOF (customer-safe)
-- ----------------------------------------------------------------------------
create or replace function public.submit_payment_proof(
  p_order_id uuid,
  p_storage_path text,
  p_amount_reported integer,
  p_sender_name text,
  p_bank_name text,
  p_transfer_date date default current_date,
  p_notes text default null
)
returns public.payment_proofs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_proof public.payment_proofs;
begin
  if v_user_id is null then
    raise exception 'Please sign in to upload payment proof.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and user_id = v_user_id
  for update;

  if v_order.id is null then
    raise exception 'Order not found.';
  end if;

  if v_order.order_status = 'cancelled' then
    raise exception 'Cannot submit payment proof for a cancelled order.';
  end if;

  if v_order.payment_status = 'verified' then
    raise exception 'Payment for this order has already been verified.';
  end if;

  if length(trim(coalesce(p_storage_path, ''))) = 0 then
    raise exception 'Payment proof file is required.';
  end if;

  if split_part(p_storage_path, '/', 1) <> v_user_id::text then
    raise exception 'Invalid payment proof storage path.';
  end if;

  insert into public.payment_proofs (
    order_id,
    user_id,
    storage_path,
    amount_reported,
    sender_name,
    bank_name,
    transfer_date,
    notes,
    status
  )
  values (
    v_order.id,
    v_user_id,
    p_storage_path,
    coalesce(p_amount_reported, v_order.total_amount),
    trim(p_sender_name),
    trim(p_bank_name),
    coalesce(p_transfer_date, current_date),
    nullif(trim(coalesce(p_notes, '')), ''),
    'pending'
  )
  returning * into v_proof;

  update public.orders
  set payment_status = 'awaiting_verification'
  where id = v_order.id;

  insert into public.notifications (user_id, title, message, type, related_entity_type, related_entity_id)
  values (
    v_user_id,
    'Payment proof submitted',
    'We received your transfer receipt for ' || v_order.order_reference || '. Our team will verify it shortly.',
    'orders',
    'order',
    v_order.id::text
  );

  return v_proof;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. CANCEL OWN ORDER (only pending & unpaid)
-- ----------------------------------------------------------------------------
create or replace function public.cancel_own_order(p_order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order public.orders;
  v_item record;
begin
  if v_user_id is null then
    raise exception 'Authentication required.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and user_id = v_user_id
  for update;

  if v_order.id is null then
    raise exception 'Order not found.';
  end if;

  if v_order.order_status <> 'pending' or v_order.payment_status = 'verified' then
    raise exception 'Only pending, unverified orders can be cancelled.';
  end if;

  -- Restore stock
  for v_item in select * from public.order_items where order_id = v_order.id
  loop
    if v_item.variant_id is not null then
      update public.product_variants
      set stock_quantity = stock_quantity + v_item.quantity
      where id = v_item.variant_id;
    end if;
    if v_item.product_id is not null then
      update public.products
      set stock_quantity = stock_quantity + v_item.quantity
      where id = v_item.product_id;
    end if;
  end loop;

  update public.orders
  set order_status = 'cancelled'
  where id = v_order.id
  returning * into v_order;

  insert into public.notifications (user_id, title, message, type, related_entity_type, related_entity_id)
  values (
    v_user_id,
    'Order cancelled: ' || v_order.order_reference,
    'Your order has been cancelled and reserved items were released.',
    'orders',
    'order',
    v_order.id::text
  );

  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. ADMIN REVIEW PAYMENT PROOF
-- ----------------------------------------------------------------------------
create or replace function public.admin_review_payment(
  p_proof_id uuid,
  p_decision text,
  p_reviewer_notes text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_proof public.payment_proofs;
  v_order public.orders;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required.';
  end if;

  if p_decision not in ('verified', 'rejected') then
    raise exception 'Invalid decision. Must be verified or rejected.';
  end if;

  select * into v_proof from public.payment_proofs where id = p_proof_id for update;
  if v_proof.id is null then
    raise exception 'Payment proof not found.';
  end if;

  update public.payment_proofs
  set
    status = p_decision,
    reviewer_notes = nullif(trim(coalesce(p_reviewer_notes, '')), ''),
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = v_proof.id;

  if p_decision = 'verified' then
    update public.orders
    set
      payment_status = 'verified',
      order_status = case when order_status = 'pending' then 'processing' else order_status end
    where id = v_proof.order_id
    returning * into v_order;

    insert into public.notifications (user_id, title, message, type, related_entity_type, related_entity_id)
    values (
      v_order.user_id,
      'Payment verified: ' || v_order.order_reference,
      'Your bank transfer has been verified. Your order is now being processed.',
      'orders',
      'order',
      v_order.id::text
    );
  else
    update public.orders
    set payment_status = 'rejected'
    where id = v_proof.order_id
    returning * into v_order;

    insert into public.notifications (user_id, title, message, type, related_entity_type, related_entity_id)
    values (
      v_order.user_id,
      'Payment proof needs attention: ' || v_order.order_reference,
      coalesce(nullif(trim(coalesce(p_reviewer_notes, '')), ''), 'Your submitted transfer receipt could not be verified. Please upload a clearer proof.'),
      'orders',
      'order',
      v_order.id::text
    );
  end if;

  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. ADMIN UPDATE ORDER STATUS (with customer notification)
-- ----------------------------------------------------------------------------
create or replace function public.admin_update_order_status(
  p_order_id uuid,
  p_new_status text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_msg text;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required.';
  end if;

  if p_new_status not in ('pending', 'processing', 'ready', 'completed', 'cancelled') then
    raise exception 'Invalid order status.';
  end if;

  update public.orders
  set order_status = p_new_status
  where id = p_order_id
  returning * into v_order;

  if v_order.id is null then
    raise exception 'Order not found.';
  end if;

  v_msg := case p_new_status
    when 'processing' then 'Your order is now being prepared by the PresUniv Store team.'
    when 'ready' then case when v_order.fulfillment_method = 'pickup'
      then 'Your merchandise is ready for pickup at the campus store!'
      else 'Your merchandise is packed and ready for delivery dispatch!' end
    when 'completed' then 'Your order has been completed. Thank you for shopping with PresUniv Store!'
    when 'cancelled' then 'Your order has been cancelled by the store administrator.'
    else 'Your order status has been updated to pending.'
  end;

  insert into public.notifications (user_id, title, message, type, related_entity_type, related_entity_id)
  values (
    v_order.user_id,
    'Order ' || v_order.order_reference || ' is ' || p_new_status,
    v_msg,
    'orders',
    'order',
    v_order.id::text
  );

  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. ADMIN DASHBOARD STATS
-- ----------------------------------------------------------------------------
create or replace function public.admin_get_dashboard_stats()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stats jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required.';
  end if;

  select jsonb_build_object(
    'total_orders', (select count(*) from public.orders),
    'total_sales', (select coalesce(sum(total_amount), 0) from public.orders where payment_status = 'verified' and order_status <> 'cancelled'),
    'pending_revenue', (select coalesce(sum(total_amount), 0) from public.orders where payment_status in ('unpaid', 'awaiting_verification') and order_status <> 'cancelled'),
    'pending_payments', (select count(*) from public.payment_proofs where status = 'pending'),
    'active_products', (select count(*) from public.products where is_active = true),
    'low_stock_products', (select count(*) from public.products where is_active = true and stock_quantity <= 5),
    'open_inquiries', (select count(*) from public.custom_inquiries where status in ('new', 'reviewing', 'quoted')),
    'total_customers', (select count(*) from public.profiles where role = 'customer')
  ) into v_stats;

  return v_stats;
end;
$$;

-- Grant execute permissions cleanly
grant execute on function public.claim_voucher(uuid) to authenticated;
grant execute on function public.create_order(jsonb, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.submit_payment_proof(uuid, text, integer, text, text, date, text) to authenticated;
grant execute on function public.cancel_own_order(uuid) to authenticated;
grant execute on function public.admin_review_payment(uuid, text, text) to authenticated;
grant execute on function public.admin_update_order_status(uuid, text) to authenticated;
grant execute on function public.admin_get_dashboard_stats() to authenticated;
