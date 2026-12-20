-- ============================================================================
-- PresUniv Store - Migration 002: Row Level Security (RLS), Auth Triggers & Storage
-- Execute after 001_schema.sql in Supabase SQL Editor.
-- ============================================================================

-- Helper: check if the current authenticated user is an admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Trigger: automatically create a customer profile when a user signs up.
-- Role is ALWAYS forced to 'customer'; client metadata can never grant admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, student_id, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'student_id', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: prevent non-admin users from escalating their own role
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    -- Allow service-role / direct SQL editor execution where auth.uid() is null
    if auth.uid() is not null then
      raise exception 'Only administrators can change account roles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.store_settings enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.vouchers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.user_vouchers enable row level security;
alter table public.payment_proofs enable row level security;
alter table public.cart_items enable row level security;
alter table public.custom_inquiries enable row level security;
alter table public.notifications enable row level security;
alter table public.favorites enable row level security;
alter table public.product_reviews enable row level security;

-- ----------------------------------------------------------------------------
-- PROFILES POLICIES
-- ----------------------------------------------------------------------------
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- STORE SETTINGS POLICIES (public read, admin write)
-- ----------------------------------------------------------------------------
drop policy if exists "store_settings_public_read" on public.store_settings;
create policy "store_settings_public_read" on public.store_settings
  for select using (true);

drop policy if exists "store_settings_admin_write" on public.store_settings;
create policy "store_settings_admin_write" on public.store_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- CATEGORIES POLICIES (public read active, admin full)
-- ----------------------------------------------------------------------------
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "categories_admin_write" on public.categories;
create policy "categories_admin_write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- PRODUCTS POLICIES (public read active, admin full)
-- ----------------------------------------------------------------------------
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (is_active = true or public.is_admin());

drop policy if exists "products_admin_write" on public.products;
create policy "products_admin_write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- PRODUCT VARIANTS POLICIES (public read active, admin full)
-- ----------------------------------------------------------------------------
drop policy if exists "variants_public_read" on public.product_variants;
create policy "variants_public_read" on public.product_variants
  for select using (is_active = true or public.is_admin());

drop policy if exists "variants_admin_write" on public.product_variants;
create policy "variants_admin_write" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- VOUCHERS POLICIES (public read active, admin full)
-- ----------------------------------------------------------------------------
drop policy if exists "vouchers_public_read" on public.vouchers;
create policy "vouchers_public_read" on public.vouchers
  for select using (is_active = true or public.is_admin());

drop policy if exists "vouchers_admin_write" on public.vouchers;
create policy "vouchers_admin_write" on public.vouchers
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- USER VOUCHERS POLICIES (read own or admin; claim via RPC or own insert)
-- ----------------------------------------------------------------------------
drop policy if exists "user_vouchers_select_own_or_admin" on public.user_vouchers;
create policy "user_vouchers_select_own_or_admin" on public.user_vouchers
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "user_vouchers_admin_manage" on public.user_vouchers;
create policy "user_vouchers_admin_manage" on public.user_vouchers
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- ORDERS POLICIES
-- Customers can ONLY read their own orders.
-- Direct INSERT/UPDATE/DELETE by customers is blocked; creation uses create_order RPC.
-- ----------------------------------------------------------------------------
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "orders_admin_delete" on public.orders;
create policy "orders_admin_delete" on public.orders
  for delete using (public.is_admin());

-- ----------------------------------------------------------------------------
-- ORDER ITEMS POLICIES (read via parent order ownership or admin)
-- ----------------------------------------------------------------------------
drop policy if exists "order_items_select_own_or_admin" on public.order_items;
create policy "order_items_select_own_or_admin" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "order_items_admin_manage" on public.order_items;
create policy "order_items_admin_manage" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- PAYMENT PROOFS POLICIES
-- Customers can only see their own proofs; only admins can verify/reject.
-- ----------------------------------------------------------------------------
drop policy if exists "payment_proofs_select_own_or_admin" on public.payment_proofs;
create policy "payment_proofs_select_own_or_admin" on public.payment_proofs
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "payment_proofs_admin_update" on public.payment_proofs;
create policy "payment_proofs_admin_update" on public.payment_proofs
  for update using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- CART ITEMS POLICIES (strictly owner-only)
-- ----------------------------------------------------------------------------
drop policy if exists "cart_items_own_all" on public.cart_items;
create policy "cart_items_own_all" on public.cart_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- CUSTOM INQUIRIES POLICIES
-- Anyone can submit an inquiry; users can read their own; admins read/manage all.
-- ----------------------------------------------------------------------------
drop policy if exists "custom_inquiries_insert_any" on public.custom_inquiries;
create policy "custom_inquiries_insert_any" on public.custom_inquiries
  for insert with check (
    (auth.uid() is null and user_id is null)
    or user_id = auth.uid()
    or user_id is null
  );

drop policy if exists "custom_inquiries_select_own_or_admin" on public.custom_inquiries;
create policy "custom_inquiries_select_own_or_admin" on public.custom_inquiries
  for select using (
    (auth.uid() is not null and user_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "custom_inquiries_admin_update" on public.custom_inquiries;
create policy "custom_inquiries_admin_update" on public.custom_inquiries
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "custom_inquiries_admin_delete" on public.custom_inquiries;
create policy "custom_inquiries_admin_delete" on public.custom_inquiries
  for delete using (public.is_admin());

-- ----------------------------------------------------------------------------
-- NOTIFICATIONS POLICIES
-- Users read & mark-read only their own notifications; admins can insert/manage.
-- ----------------------------------------------------------------------------
drop policy if exists "notifications_select_own_or_admin" on public.notifications;
create policy "notifications_select_own_or_admin" on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "notifications_admin_insert" on public.notifications;
create policy "notifications_admin_insert" on public.notifications
  for insert with check (public.is_admin());

drop policy if exists "notifications_admin_delete" on public.notifications;
create policy "notifications_admin_delete" on public.notifications
  for delete using (public.is_admin());

-- ----------------------------------------------------------------------------
-- FAVORITES POLICIES (strictly owner-only)
-- ----------------------------------------------------------------------------
drop policy if exists "favorites_own_all" on public.favorites;
create policy "favorites_own_all" on public.favorites
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- PRODUCT REVIEWS POLICIES (public read, authenticated write own)
-- ----------------------------------------------------------------------------
drop policy if exists "reviews_public_read" on public.product_reviews;
create policy "reviews_public_read" on public.product_reviews
  for select using (true);

drop policy if exists "reviews_insert_own" on public.product_reviews;
create policy "reviews_insert_own" on public.product_reviews
  for insert with check (user_id = auth.uid());

drop policy if exists "reviews_update_own" on public.product_reviews;
create policy "reviews_update_own" on public.product_reviews
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "reviews_delete_own_or_admin" on public.product_reviews;
create policy "reviews_delete_own_or_admin" on public.product_reviews
  for delete using (user_id = auth.uid() or public.is_admin());

-- ============================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('custom-references', 'custom-references', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- PRODUCT IMAGES: public read, admin write/delete
drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());

-- AVATARS: public read, user writes only under own folder (<auth.uid()>/...)
drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_owner_insert" on storage.objects;
create policy "avatars_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_update" on storage.objects;
create policy "avatars_owner_update" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_owner_delete" on storage.objects;
create policy "avatars_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- PAYMENT PROOFS (PRIVATE): owner uploads & reads own folder (<auth.uid()>/...), admin reads all
drop policy if exists "payment_proofs_owner_insert" on storage.objects;
create policy "payment_proofs_owner_insert" on storage.objects
  for insert with check (
    bucket_id = 'payment-proofs'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "payment_proofs_owner_or_admin_read" on storage.objects;
create policy "payment_proofs_owner_or_admin_read" on storage.objects
  for select using (
    bucket_id = 'payment-proofs'
    and (
      public.is_admin()
      or (auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

drop policy if exists "payment_proofs_admin_delete" on storage.objects;
create policy "payment_proofs_admin_delete" on storage.objects
  for delete using (bucket_id = 'payment-proofs' and public.is_admin());

-- CUSTOM REFERENCES (PRIVATE): public/authenticated upload to their folder or 'guest/', owner/admin read
drop policy if exists "custom_refs_upload" on storage.objects;
create policy "custom_refs_upload" on storage.objects
  for insert with check (
    bucket_id = 'custom-references'
    and (
      (auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text)
      or (auth.uid() is null and (storage.foldername(name))[1] = 'guest')
    )
  );

drop policy if exists "custom_refs_owner_or_admin_read" on storage.objects;
create policy "custom_refs_owner_or_admin_read" on storage.objects
  for select using (
    bucket_id = 'custom-references'
    and (
      public.is_admin()
      or (auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

drop policy if exists "custom_refs_admin_delete" on storage.objects;
create policy "custom_refs_admin_delete" on storage.objects
  for delete using (bucket_id = 'custom-references' and public.is_admin());
