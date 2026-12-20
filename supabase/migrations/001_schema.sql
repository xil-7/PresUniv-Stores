-- ============================================================================
-- PresUniv Store - Migration 001: Database Schema
-- Execute this file first in Supabase SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function to maintain updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  student_id text,
  phone text default '',
  avatar_url text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. STORE SETTINGS (single-row admin-configurable bank & store metadata)
-- No real or fake bank account numbers are hardcoded here.
-- ----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'PresUniv Store',
  bank_name text not null default '',
  bank_account_name text not null default '',
  bank_account_number text not null default '',
  bank_branch text not null default '',
  payment_instructions text not null default 'Transfer the exact order total, include your order reference in the transfer note, then upload your payment receipt on the Order Details page for verification.',
  pickup_location text not null default 'President University Building A, Jababeka, Cikarang',
  store_hours text not null default 'Monday – Friday, 09:00 – 16:00 WIB (confirm with university)',
  contact_email text not null default '',
  contact_phone text not null default '',
  instagram_handle text not null default '@presunivstore',
  delivery_fee_flat integer not null default 15000 check (delivery_fee_flat >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  image_url text,
  image_crop text not null default 'jacket',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_categories_active_sort on public.categories(is_active, sort_order);

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  price integer not null check (price >= 0),
  category_id uuid not null references public.categories(id) on delete restrict,
  image_url text,
  image_crop text not null default 'jacket',
  tone text not null default '',
  status text not null default 'READY STOCK' check (status in ('READY STOCK', 'PRE-ORDER')),
  preorder_deadline timestamptz,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_featured boolean not null default false,
  is_active boolean not null default true,
  popularity_score integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_active_status on public.products(is_active, status);
create index if not exists idx_products_featured on public.products(is_featured) where is_featured = true;
create index if not exists idx_products_popularity on public.products(popularity_score desc);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PRODUCT VARIANTS
-- ----------------------------------------------------------------------------
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null default 'One size',
  color text not null default 'Default',
  sku text not null unique,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, size, color)
);

create index if not exists idx_product_variants_product on public.product_variants(product_id);

-- ----------------------------------------------------------------------------
-- 6. VOUCHERS
-- ----------------------------------------------------------------------------
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null default '',
  discount_type text not null check (discount_type in ('percentage', 'fixed', 'free_shipping')),
  discount_value integer not null check (discount_value >= 0),
  min_purchase integer not null default 0 check (min_purchase >= 0),
  max_discount integer check (max_discount is null or max_discount >= 0),
  expires_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit >= 0),
  used_count integer not null default 0 check (used_count >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_vouchers_code_active on public.vouchers(upper(code), is_active);

-- ----------------------------------------------------------------------------
-- 7. ORDERS
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  order_reference text not null unique,
  subtotal integer not null check (subtotal >= 0),
  discount_amount integer not null default 0 check (discount_amount >= 0),
  shipping_fee integer not null default 0 check (shipping_fee >= 0),
  total_amount integer not null check (total_amount >= 0),
  voucher_id uuid references public.vouchers(id) on delete set null,
  voucher_code_snapshot text,
  fulfillment_method text not null check (fulfillment_method in ('pickup', 'delivery')),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_address text,
  customer_notes text,
  payment_method text not null default 'bank_transfer' check (payment_method in ('bank_transfer')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'awaiting_verification', 'verified', 'rejected')),
  order_status text not null default 'pending' check (order_status in ('pending', 'processing', 'ready', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_user_created on public.orders(user_id, created_at desc);
create index if not exists idx_orders_status on public.orders(order_status);
create index if not exists idx_orders_payment_status on public.orders(payment_status);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. ORDER ITEMS (immutable snapshots of purchased merchandise)
-- ----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name_snapshot text not null,
  selected_size text not null default 'One size',
  selected_color text not null default 'Default',
  quantity integer not null check (quantity > 0),
  unit_price integer not null check (unit_price >= 0),
  total_price integer not null check (total_price >= 0),
  image_url_snapshot text,
  image_crop_snapshot text not null default 'jacket'
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- ----------------------------------------------------------------------------
-- 9. USER VOUCHERS (claimed & redeemed vouchers per customer)
-- ----------------------------------------------------------------------------
create table if not exists public.user_vouchers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  voucher_id uuid not null references public.vouchers(id) on delete cascade,
  status text not null default 'claimed' check (status in ('claimed', 'used')),
  claimed_at timestamptz not null default now(),
  used_at timestamptz,
  order_id uuid references public.orders(id) on delete set null,
  unique (user_id, voucher_id)
);

create index if not exists idx_user_vouchers_user on public.user_vouchers(user_id);

-- ----------------------------------------------------------------------------
-- 10. PAYMENT PROOFS (manual bank transfer receipts)
-- ----------------------------------------------------------------------------
create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null,
  amount_reported integer not null check (amount_reported >= 0),
  sender_name text not null,
  bank_name text not null,
  transfer_date date not null default current_date,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  reviewer_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_proofs_order on public.payment_proofs(order_id);
create index if not exists idx_payment_proofs_status on public.payment_proofs(status);

-- ----------------------------------------------------------------------------
-- 11. CART ITEMS (cross-device authenticated cart persistence)
-- ----------------------------------------------------------------------------
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete cascade,
  selected_size text not null default 'One size',
  selected_color text not null default 'Default',
  quantity integer not null check (quantity > 0 and quantity <= 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id, selected_size, selected_color)
);

create index if not exists idx_cart_items_user on public.cart_items(user_id);

drop trigger if exists trg_cart_items_updated_at on public.cart_items;
create trigger trg_cart_items_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. CUSTOM MERCHANDISE INQUIRIES
-- ----------------------------------------------------------------------------
create table if not exists public.custom_inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  inquiry_reference text not null unique,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  organization text,
  event_name text,
  merchandise_type text not null,
  quantity integer not null check (quantity > 0),
  budget text,
  deadline date,
  description text not null,
  reference_image_path text,
  additional_notes text,
  status text not null default 'new' check (status in ('new', 'reviewing', 'quoted', 'approved', 'rejected', 'completed')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_custom_inquiries_user on public.custom_inquiries(user_id);
create index if not exists idx_custom_inquiries_status on public.custom_inquiries(status);

drop trigger if exists trg_custom_inquiries_updated_at on public.custom_inquiries;
create trigger trg_custom_inquiries_updated_at
  before update on public.custom_inquiries
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 13. NOTIFICATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'system' check (type in ('orders', 'products', 'promos', 'system')),
  related_entity_type text,
  related_entity_id text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created on public.notifications(user_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications(user_id) where is_read = false;

-- ----------------------------------------------------------------------------
-- 14. FAVORITES (wishlist)
-- ----------------------------------------------------------------------------
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create index if not exists idx_favorites_user on public.favorites(user_id);

-- ----------------------------------------------------------------------------
-- 15. PRODUCT REVIEWS
-- ----------------------------------------------------------------------------
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create index if not exists idx_product_reviews_product on public.product_reviews(product_id, created_at desc);
