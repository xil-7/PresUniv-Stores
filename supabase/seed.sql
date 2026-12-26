-- ============================================================================
-- PresUniv Store - Final Product Catalogue Seed Data
-- Safe to re-run (uses ON CONFLICT clauses).
-- Execute after migrations 001, 002, and 003 in Supabase SQL Editor.
--
-- IMPORTANT DATA NOTE:
-- Prices, variants, and stock counts below are illustrative prototype values
-- based on PresUniv_Store_Final_Product_Catalogue.csv. Confirm every price,
-- color, size, and availability with the PresUniv Store team before live sales.
-- The images under /assets/catalogue/ are temporary concept mockups.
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

-- Deactivate legacy initial prototype categories/products if present (preserves order history)
update public.categories set is_active = false where slug = 'academic';
update public.products set is_active = false where slug in (
  'presuniv-varsity-jacket',
  'essential-crest-tee',
  'heritage-thermal-tumbler',
  'classic-campus-cap',
  'presunivers-notebook-set',
  'founders-edition-hoodie'
);

-- ----------------------------------------------------------------------------
-- CATEGORIES (5)
-- ----------------------------------------------------------------------------
insert into public.categories (name, slug, description, image_url, image_crop, sort_order, is_active)
values
  ('Apparel', 'apparel', 'Hoodies, T-shirts, and polo shirts featuring President University identity.', '/assets/catalogue/01_hoodie.png', 'hoodie', 1, true),
  ('Drinkware', 'drinkware', 'Insulated President University tumblers for everyday campus life.', '/assets/catalogue/02_tumbler.png', 'tumbler', 2, true),
  ('Bags', 'bags', 'Structured campus canvas tote bags with navy and red accents.', '/assets/catalogue/03_tote_bag.png', 'jacket', 3, true),
  ('Accessories', 'accessories', 'Lanyards, keychains, enamel pins, and adjustable campus caps.', '/assets/catalogue/05_accessories.png', 'cap', 4, true),
  ('Academic Supplies', 'academic-supplies', 'Notebooks, stationery sets, textbooks, and study materials.', '/assets/catalogue/06_notebook.png', 'notebook', 5, true)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  image_url = excluded.image_url,
  image_crop = excluded.image_crop,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- ----------------------------------------------------------------------------
-- PRODUCTS (PR001 - PR012)
-- ----------------------------------------------------------------------------
insert into public.products (
  name, slug, description, price, category_id, image_url, image_crop, tone, status, preorder_deadline, stock_quantity, is_featured, is_active, popularity_score
)
values
  (
    'President Store 2026 Hoodie',
    'president-store-2026-hoodie',
    'Signature pullover hoodie with collegiate President University lettering and red accent bar. Available in Pink, Lavender, Maroon, and Forest Green (sizes S–XL). Historical limited pre-order item — confirm current campaign availability before purchasing. Temporary concept mockup shown.',
    180000,
    (select id from public.categories where slug = 'apparel'),
    '/assets/catalogue/01_hoodie.png',
    'hoodie',
    'Pink / Lavender / Maroon / Forest Green',
    'PRE-ORDER',
    now() + interval '35 days',
    160,
    true,
    true,
    100
  ),
  (
    'President University T-Shirt',
    'president-university-t-shirt',
    'Soft everyday cotton crew-neck T-shirt featuring the classic President University arched print and crimson accent. Choose from Red, Pink, Royal Blue, or Navy Blue in sizes S–XL. Temporary concept mockup shown.',
    95000,
    (select id from public.categories where slug = 'apparel'),
    '/assets/catalogue/04_tshirt.png',
    'tee',
    'Red / Pink / Royal Blue / Navy Blue',
    'READY STOCK',
    null,
    240,
    true,
    true,
    96
  ),
  (
    'President University Polo Shirt',
    'president-university-polo-shirt',
    'Smart-casual collared campus polo shirt in classic Navy Blue, tailored for lectures, presentations, and committee events. Sizes S–XL. Suggested color option — confirm live stock with PresUniv Store. Temporary concept mockup shown.',
    125000,
    (select id from public.categories where slug = 'apparel'),
    '/assets/catalogue/04_tshirt.png',
    'tee',
    'Navy Blue',
    'READY STOCK',
    null,
    48,
    true,
    true,
    88
  ),
  (
    'President University Tumbler',
    'president-university-tumbler',
    'Insulated stainless steel handled tumbler with President University crest. Available in Cream/White with Red-Navy accents, Navy Blue, Pink, and Dark Green. One size. Temporary concept mockup shown.',
    85000,
    (select id from public.categories where slug = 'drinkware'),
    '/assets/catalogue/02_tumbler.png',
    'tumbler',
    'Cream/White / Navy / Pink / Dark Green',
    'READY STOCK',
    null,
    72,
    true,
    true,
    94
  ),
  (
    'President University Tote Bag',
    'president-university-tote-bag',
    'Structured cream canvas campus tote bag with navy base, reinforced straps, front slip pocket, and red zipper pull detail. One size. Temporary concept mockup shown.',
    65000,
    (select id from public.categories where slug = 'bags'),
    '/assets/catalogue/03_tote_bag.png',
    'jacket',
    'Cream/White with Navy and Royal Blue accents',
    'READY STOCK',
    null,
    30,
    true,
    true,
    91
  ),
  (
    'President University Lanyard',
    'president-university-lanyard',
    'Durable woven campus ID lanyard with metal clasp and matching card holder direction. Available in Navy-Red pattern and Multicolor pattern. One size. Temporary concept mockup shown.',
    25000,
    (select id from public.categories where slug = 'accessories'),
    '/assets/catalogue/05_accessories.png',
    'cap',
    'Navy-Red pattern / Multicolor pattern',
    'READY STOCK',
    null,
    80,
    true,
    true,
    86
  ),
  (
    'President University Keychain',
    'president-university-keychain',
    'Metal campus keychain featuring the President University crest emblem. Choose between Navy PU emblem, Red PU emblem, or White crest design. One size. Temporary concept mockup shown.',
    20000,
    (select id from public.categories where slug = 'accessories'),
    '/assets/catalogue/05_accessories.png',
    'cap',
    'Navy PU / Red PU / White Crest',
    'READY STOCK',
    null,
    105,
    false,
    true,
    79
  ),
  (
    'President University Enamel Pin',
    'president-university-enamel-pin',
    'Polished shield-shaped enamel lapel pin for bags, jackets, and lanyards. Available in Navy, Red, and White crest-style designs. One size. Temporary concept mockup shown.',
    20000,
    (select id from public.categories where slug = 'accessories'),
    '/assets/catalogue/05_accessories.png',
    'cap',
    'Navy / Red / White',
    'READY STOCK',
    null,
    105,
    false,
    true,
    76
  ),
  (
    'President University Cap',
    'president-university-cap',
    'Classic structured campus cap in Navy Blue with adjustable back strap. One size / adjustable. Confirm live model and stock with PresUniv Store. Temporary concept mockup shown.',
    65000,
    (select id from public.categories where slug = 'accessories'),
    '/assets/catalogue/05_accessories.png',
    'cap',
    'Navy Blue',
    'READY STOCK',
    null,
    25,
    false,
    true,
    82
  ),
  (
    'President University Notebook',
    'president-university-notebook',
    'Spiral-bound hardcover campus notebook with elastic strap and President University crest. Available in Cream and Navy Blue (suggested variant). One size. Temporary concept mockup shown.',
    35000,
    (select id from public.categories where slug = 'academic-supplies'),
    '/assets/catalogue/06_notebook.png',
    'notebook',
    'Cream / Navy Blue',
    'READY STOCK',
    null,
    90,
    true,
    true,
    84
  ),
  (
    'President University Stationery Set',
    'president-university-stationery-set',
    'Everyday study stationery bundle with coordinated Navy-Red President University accents. Sold as a complete set. Confirm exact contents and live price with the store. Temporary concept mockup shown.',
    25000,
    (select id from public.categories where slug = 'academic-supplies'),
    '/assets/catalogue/06_notebook.png',
    'notebook',
    'Navy-Red accents',
    'READY STOCK',
    null,
    40,
    false,
    true,
    74
  ),
  (
    'Textbooks and Study Materials',
    'textbooks-and-study-materials',
    'Required President University textbooks, course modules, and faculty study materials. Price and availability vary by book title and edition — contact the store team or submit an inquiry to check current stock.',
    0,
    (select id from public.categories where slug = 'academic-supplies'),
    '/assets/catalogue/06_notebook.png',
    'notebook',
    'Varies by title & edition',
    'PRE-ORDER',
    null,
    0,
    false,
    true,
    68
  )
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  price = excluded.price,
  category_id = excluded.category_id,
  image_url = excluded.image_url,
  image_crop = excluded.image_crop,
  tone = excluded.tone,
  status = excluded.status,
  preorder_deadline = excluded.preorder_deadline,
  stock_quantity = excluded.stock_quantity,
  is_featured = excluded.is_featured,
  is_active = excluded.is_active,
  popularity_score = excluded.popularity_score;

-- ----------------------------------------------------------------------------
-- PRODUCT VARIANTS (Color x Size combinations)
-- ----------------------------------------------------------------------------
insert into public.product_variants (product_id, size, color, sku, stock_quantity, is_active)
select p.id, v.size, v.color, v.sku, v.qty, true
from public.products p
join (values
  -- PR001: President Store 2026 Hoodie (Pink, Lavender, Maroon, Forest Green x S-XL)
  ('president-store-2026-hoodie', 'S',  'Pink',         'PR001-PIN-S',  10),
  ('president-store-2026-hoodie', 'M',  'Pink',         'PR001-PIN-M',  10),
  ('president-store-2026-hoodie', 'L',  'Pink',         'PR001-PIN-L',  10),
  ('president-store-2026-hoodie', 'XL', 'Pink',         'PR001-PIN-XL', 10),
  ('president-store-2026-hoodie', 'S',  'Lavender',     'PR001-LAV-S',  10),
  ('president-store-2026-hoodie', 'M',  'Lavender',     'PR001-LAV-M',  10),
  ('president-store-2026-hoodie', 'L',  'Lavender',     'PR001-LAV-L',  10),
  ('president-store-2026-hoodie', 'XL', 'Lavender',     'PR001-LAV-XL', 10),
  ('president-store-2026-hoodie', 'S',  'Maroon',       'PR001-MAR-S',  10),
  ('president-store-2026-hoodie', 'M',  'Maroon',       'PR001-MAR-M',  10),
  ('president-store-2026-hoodie', 'L',  'Maroon',       'PR001-MAR-L',  10),
  ('president-store-2026-hoodie', 'XL', 'Maroon',       'PR001-MAR-XL', 10),
  ('president-store-2026-hoodie', 'S',  'Forest Green', 'PR001-FGR-S',  10),
  ('president-store-2026-hoodie', 'M',  'Forest Green', 'PR001-FGR-M',  10),
  ('president-store-2026-hoodie', 'L',  'Forest Green', 'PR001-FGR-L',  10),
  ('president-store-2026-hoodie', 'XL', 'Forest Green', 'PR001-FGR-XL', 10),

  -- PR002: President University T-Shirt (Red, Pink, Royal Blue, Navy Blue x S-XL)
  ('president-university-t-shirt', 'S',  'Red',        'PR002-RED-S',  15),
  ('president-university-t-shirt', 'M',  'Red',        'PR002-RED-M',  15),
  ('president-university-t-shirt', 'L',  'Red',        'PR002-RED-L',  15),
  ('president-university-t-shirt', 'XL', 'Red',        'PR002-RED-XL', 15),
  ('president-university-t-shirt', 'S',  'Pink',       'PR002-PIN-S',  15),
  ('president-university-t-shirt', 'M',  'Pink',       'PR002-PIN-M',  15),
  ('president-university-t-shirt', 'L',  'Pink',       'PR002-PIN-L',  15),
  ('president-university-t-shirt', 'XL', 'Pink',       'PR002-PIN-XL', 15),
  ('president-university-t-shirt', 'S',  'Royal Blue', 'PR002-RBL-S',  15),
  ('president-university-t-shirt', 'M',  'Royal Blue', 'PR002-RBL-M',  15),
  ('president-university-t-shirt', 'L',  'Royal Blue', 'PR002-RBL-L',  15),
  ('president-university-t-shirt', 'XL', 'Royal Blue', 'PR002-RBL-XL', 15),
  ('president-university-t-shirt', 'S',  'Navy Blue',  'PR002-NVB-S',  15),
  ('president-university-t-shirt', 'M',  'Navy Blue',  'PR002-NVB-M',  15),
  ('president-university-t-shirt', 'L',  'Navy Blue',  'PR002-NVB-L',  15),
  ('president-university-t-shirt', 'XL', 'Navy Blue',  'PR002-NVB-XL', 15),

  -- PR003: President University Polo Shirt (Navy Blue x S-XL)
  ('president-university-polo-shirt', 'S',  'Navy Blue', 'PR003-NVB-S',  12),
  ('president-university-polo-shirt', 'M',  'Navy Blue', 'PR003-NVB-M',  12),
  ('president-university-polo-shirt', 'L',  'Navy Blue', 'PR003-NVB-L',  12),
  ('president-university-polo-shirt', 'XL', 'Navy Blue', 'PR003-NVB-XL', 12),

  -- PR004: President University Tumbler
  ('president-university-tumbler', 'One size', 'Cream/White with Red-Navy accents', 'PR004-CRN-OS', 18),
  ('president-university-tumbler', 'One size', 'Navy Blue',                         'PR004-NVB-OS', 18),
  ('president-university-tumbler', 'One size', 'Pink',                              'PR004-PIN-OS', 18),
  ('president-university-tumbler', 'One size', 'Dark Green',                        'PR004-DGR-OS', 18),

  -- PR005: President University Tote Bag
  ('president-university-tote-bag', 'One size', 'Cream/White with Navy and Royal Blue accents', 'PR005-CRB-OS', 30),

  -- PR006: President University Lanyard
  ('president-university-lanyard', 'One size', 'Navy-Red pattern',   'PR006-NRP-OS', 40),
  ('president-university-lanyard', 'One size', 'Multicolor pattern', 'PR006-MCP-OS', 40),

  -- PR007: President University Keychain
  ('president-university-keychain', 'One size', 'Navy PU emblem',      'PR007-NPE-OS', 35),
  ('president-university-keychain', 'One size', 'Red PU emblem',       'PR007-RPE-OS', 35),
  ('president-university-keychain', 'One size', 'White crest design',  'PR007-WCD-OS', 35),

  -- PR008: President University Enamel Pin
  ('president-university-enamel-pin', 'One size', 'Navy',  'PR008-NVY-OS', 35),
  ('president-university-enamel-pin', 'One size', 'Red',   'PR008-RED-OS', 35),
  ('president-university-enamel-pin', 'One size', 'White', 'PR008-WHT-OS', 35),

  -- PR009: President University Cap
  ('president-university-cap', 'One size / adjustable', 'Navy Blue', 'PR009-NVB-OS', 25),

  -- PR010: President University Notebook
  ('president-university-notebook', 'One size', 'Cream',     'PR010-CRM-OS', 45),
  ('president-university-notebook', 'One size', 'Navy Blue', 'PR010-NVB-OS', 45),

  -- PR011: President University Stationery Set
  ('president-university-stationery-set', 'Set', 'Navy-Red accents', 'PR011-NRA-SET', 40)
) as v(slug, size, color, sku, qty) on p.slug = v.slug
on conflict (sku) do update set
  size = excluded.size,
  color = excluded.color,
  stock_quantity = excluded.stock_quantity,
  is_active = true;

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
