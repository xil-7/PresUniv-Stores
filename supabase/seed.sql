-- ============================================================================
-- PresUniv Store - Seed Data
-- Safe to re-run (uses ON CONFLICT clauses).
-- Execute after migrations 001, 002, and 003 in Supabase SQL Editor.
-- ============================================================================

-- Default store settings (bank account intentionally blank — configure via Admin Dashboard)
insert into public.store_settings (
  id,
  store_name,
  bank_name,
  bank_account_name,
  bank_account_number,
  bank_branch,
  payment_instructions,
  pickup_location,
  store_hours,
  contact_email,
  contact_phone,
  instagram_handle,
  delivery_fee_flat
)
values (
  1,
  'PresUniv Store',
  '',
  '',
  '',
  '',
  'Transfer the exact order total to the official bank account shown above, include your order reference in the transfer note, and upload your receipt below. Our team will verify your payment manually.',
  'President University Building A, Jababeka, Cikarang',
  'Monday – Friday, 09:00 – 16:00 WIB',
  '',
  '',
  '@presunivstore',
  15000
)
on conflict (id) do nothing;

-- Categories
insert into public.categories (name, slug, description, image_crop, sort_order, is_active)
values
  ('Apparel', 'apparel', 'Varsity jackets, hoodies, tees, and campus outerwear.', 'jacket', 1, true),
  ('Accessories', 'accessories', 'Caps, tote bags, and everyday campus gear.', 'cap', 2, true),
  ('Drinkware', 'drinkware', 'Insulated thermal tumblers and campus bottles.', 'tumbler', 3, true),
  ('Academic', 'academic', 'Notebooks, stationery sets, and study essentials.', 'notebook', 4, true)
on conflict (slug) do nothing;

-- Products
insert into public.products (
  name, slug, description, price, category_id, image_crop, tone, status, preorder_deadline, stock_quantity, is_featured, is_active, popularity_score
)
values
  (
    'PresUniv Varsity Jacket',
    'presuniv-varsity-jacket',
    'Signature collegiate wool-blend varsity jacket featuring navy body, cream sleeves, rib-knit striped cuffs, and the embroidered President University crest.',
    489000,
    (select id from public.categories where slug = 'apparel'),
    'jacket',
    'Navy / Cream',
    'READY STOCK',
    null,
    40,
    true,
    true,
    98
  ),
  (
    'Essential Crest Tee',
    'essential-crest-tee',
    'Breathable 24s combed cotton tee in warm ivory with a crisp embroidered PresUniv crest on the chest. Tailored for daily campus wear.',
    159000,
    (select id from public.categories where slug = 'apparel'),
    'tee',
    'Ivory',
    'READY STOCK',
    null,
    60,
    true,
    true,
    92
  ),
  (
    'Heritage Thermal Tumbler',
    'heritage-thermal-tumbler',
    'Double-wall stainless steel insulated tumbler in midnight navy. Keeps drinks cold for 12 hours or hot for 6 hours with a spill-resistant lid.',
    189000,
    (select id from public.categories where slug = 'drinkware'),
    'tumbler',
    'Midnight Navy',
    'READY STOCK',
    null,
    35,
    true,
    true,
    85
  ),
  (
    'Classic Campus Cap',
    'classic-campus-cap',
    'Structured brushed-cotton twill dad cap in stone ivory with embroidered navy crest and adjustable metal strap.',
    139000,
    (select id from public.categories where slug = 'accessories'),
    'cap',
    'Stone',
    'PRE-ORDER',
    now() + interval '30 days',
    50,
    true,
    true,
    78
  ),
  (
    'PresUnivers Notebook Set',
    'presunivers-notebook-set',
    'Hardcover ruled notebook duo in navy and crimson with acid-free 100gsm pages, ribbon bookmark, and subtle crest debossing.',
    79000,
    (select id from public.categories where slug = 'academic'),
    'notebook',
    'Navy / Red',
    'READY STOCK',
    null,
    80,
    false,
    true,
    70
  ),
  (
    'Founders Edition Hoodie',
    'founders-edition-hoodie',
    'Heavyweight 380gsm brushed fleece pullover hoodie in deep navy with tonal embroidered shield crest. Limited seasonal pre-order batch.',
    349000,
    (select id from public.categories where slug = 'apparel'),
    'hoodie',
    'Navy',
    'PRE-ORDER',
    now() + interval '21 days',
    45,
    true,
    true,
    95
  )
on conflict (slug) do nothing;

-- Product Variants (Apparel sizes S/M/L/XL, standard variants for others)
insert into public.product_variants (product_id, size, color, sku, stock_quantity, is_active)
select p.id, v.size, v.color, v.sku, v.qty, true
from public.products p
join (values
  ('presuniv-varsity-jacket', 'S',  'Navy / Cream', 'PU-VJ-NC-S',  8),
  ('presuniv-varsity-jacket', 'M',  'Navy / Cream', 'PU-VJ-NC-M',  12),
  ('presuniv-varsity-jacket', 'L',  'Navy / Cream', 'PU-VJ-NC-L',  12),
  ('presuniv-varsity-jacket', 'XL', 'Navy / Cream', 'PU-VJ-NC-XL', 8),
  ('essential-crest-tee',     'S',  'Ivory',        'PU-CT-IV-S',  15),
  ('essential-crest-tee',     'M',  'Ivory',        'PU-CT-IV-M',  18),
  ('essential-crest-tee',     'L',  'Ivory',        'PU-CT-IV-L',  15),
  ('essential-crest-tee',     'XL', 'Ivory',        'PU-CT-IV-XL', 12),
  ('heritage-thermal-tumbler','One size', 'Midnight Navy', 'PU-TB-MN-OS', 35),
  ('classic-campus-cap',      'One size', 'Stone',         'PU-CP-ST-OS', 50),
  ('presunivers-notebook-set','One size', 'Navy / Red',    'PU-NB-NR-OS', 80),
  ('founders-edition-hoodie', 'S',  'Navy',         'PU-FH-NV-S',  10),
  ('founders-edition-hoodie', 'M',  'Navy',         'PU-FH-NV-M',  14),
  ('founders-edition-hoodie', 'L',  'Navy',         'PU-FH-NV-L',  13),
  ('founders-edition-hoodie', 'XL', 'Navy',         'PU-FH-NV-XL', 8)
) as v(slug, size, color, sku, qty) on p.slug = v.slug
on conflict (sku) do nothing;

-- Vouchers
insert into public.vouchers (
  code, title, description, discount_type, discount_value, min_purchase, max_discount, expires_at, usage_limit, is_active
)
values
  (
    'PRESUNIV10',
    'Student Special',
    '10% off your merchandise order. Min. spend Rp200.000.',
    'percentage',
    10,
    200000,
    100000,
    now() + interval '180 days',
    500,
    true
  ),
  (
    'CAMPUSFREE',
    'Campus Delivery',
    'Free delivery fee on orders above Rp250.000.',
    'free_shipping',
    15000,
    250000,
    15000,
    now() + interval '180 days',
    300,
    true
  ),
  (
    'BUNDLE15',
    'Campus Essentials',
    '15% off bundles when spending Rp450.000 or more.',
    'percentage',
    15,
    450000,
    150000,
    now() + interval '180 days',
    200,
    true
  )
on conflict (code) do nothing;
