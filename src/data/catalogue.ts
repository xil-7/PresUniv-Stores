import type { Category, Product, ProductVariant } from '@/types/database'

const NOW_ISO = '2026-12-26T00:00:00.000Z'
const PO_DEADLINE_ISO = '2027-01-31T16:59:59.000Z'

export const CATALOGUE_CATEGORIES: Category[] = [
  {
    id: 'cat-apparel',
    name: 'Apparel',
    slug: 'apparel',
    description: 'Hoodies, T-shirts, and polo shirts featuring President University identity.',
    image_url: '/assets/catalogue/01_hoodie.png',
    image_crop: 'hoodie',
    sort_order: 1,
    is_active: true,
    created_at: NOW_ISO,
  },
  {
    id: 'cat-drinkware',
    name: 'Drinkware',
    slug: 'drinkware',
    description: 'Insulated President University tumblers for everyday campus life.',
    image_url: '/assets/catalogue/02_tumbler.png',
    image_crop: 'tumbler',
    sort_order: 2,
    is_active: true,
    created_at: NOW_ISO,
  },
  {
    id: 'cat-bags',
    name: 'Bags',
    slug: 'bags',
    description: 'Structured campus canvas tote bags with navy and red accents.',
    image_url: '/assets/catalogue/03_tote_bag.png',
    image_crop: 'jacket',
    sort_order: 3,
    is_active: true,
    created_at: NOW_ISO,
  },
  {
    id: 'cat-accessories',
    name: 'Accessories',
    slug: 'accessories',
    description: 'Lanyards, keychains, enamel pins, and adjustable campus caps.',
    image_url: '/assets/catalogue/05_accessories.png',
    image_crop: 'cap',
    sort_order: 4,
    is_active: true,
    created_at: NOW_ISO,
  },
  {
    id: 'cat-academic-supplies',
    name: 'Academic Supplies',
    slug: 'academic-supplies',
    description: 'Notebooks, stationery sets, textbooks, and study materials.',
    image_url: '/assets/catalogue/06_notebook.png',
    image_crop: 'notebook',
    sort_order: 5,
    is_active: true,
    created_at: NOW_ISO,
  },
]

const catBySlug = (slug: string): Category =>
  CATALOGUE_CATEGORIES.find((c) => c.slug === slug) ?? CATALOGUE_CATEGORIES[0]

function makeVariants(
  productId: string,
  skuPrefix: string,
  colors: string[],
  sizes: string[],
  stockPerVariant: number,
): ProductVariant[] {
  const list: ProductVariant[] = []
  for (const color of colors) {
    const colorCode = color
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 4)
      .toUpperCase()
    for (const size of sizes) {
      const sizeCode = size
        .replace(/[^a-zA-Z0-9]+/g, '')
        .slice(0, 4)
        .toUpperCase()
      list.push({
        id: `${productId}-${colorCode}-${sizeCode}`,
        product_id: productId,
        size,
        color,
        sku: `${skuPrefix}-${colorCode}-${sizeCode}`,
        stock_quantity: stockPerVariant,
        is_active: true,
        created_at: NOW_ISO,
      })
    }
  }
  return list
}

const rawProducts: Array<{
  id: string
  skuPrefix: string
  name: string
  slug: string
  description: string
  price: number
  categorySlug: string
  imageUrl: string
  imageCrop: string
  tone: string
  colors: string[]
  sizes: string[]
  stockPerVariant: number
  status: 'READY STOCK' | 'PRE-ORDER'
  preorderDeadline: string | null
  isFeatured: boolean
  popularity: number
}> = [
  {
    id: 'prod-pr001',
    skuPrefix: 'PR001',
    name: 'President Store 2026 Hoodie',
    slug: 'president-store-2026-hoodie',
    description:
      'Signature pullover hoodie with collegiate President University lettering and red accent bar. Available in Pink, Lavender, Maroon, and Forest Green (sizes S–XL). Historical limited pre-order item — confirm current campaign availability before purchasing. Temporary concept mockup shown.',
    price: 180000,
    categorySlug: 'apparel',
    imageUrl: '/assets/catalogue/01_hoodie.png',
    imageCrop: 'hoodie',
    tone: 'Pink / Lavender / Maroon / Forest Green',
    colors: ['Pink', 'Lavender', 'Maroon', 'Forest Green'],
    sizes: ['S', 'M', 'L', 'XL'],
    stockPerVariant: 10,
    status: 'PRE-ORDER',
    preorderDeadline: PO_DEADLINE_ISO,
    isFeatured: true,
    popularity: 100,
  },
  {
    id: 'prod-pr002',
    skuPrefix: 'PR002',
    name: 'President University T-Shirt',
    slug: 'president-university-t-shirt',
    description:
      'Soft everyday cotton crew-neck T-shirt featuring the classic President University arched print and crimson accent. Choose from Red, Pink, Royal Blue, or Navy Blue in sizes S–XL. Temporary concept mockup shown.',
    price: 95000,
    categorySlug: 'apparel',
    imageUrl: '/assets/catalogue/04_tshirt.png',
    imageCrop: 'tee',
    tone: 'Red / Pink / Royal Blue / Navy Blue',
    colors: ['Red', 'Pink', 'Royal Blue', 'Navy Blue'],
    sizes: ['S', 'M', 'L', 'XL'],
    stockPerVariant: 15,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: true,
    popularity: 96,
  },
  {
    id: 'prod-pr003',
    skuPrefix: 'PR003',
    name: 'President University Polo Shirt',
    slug: 'president-university-polo-shirt',
    description:
      'Smart-casual collared campus polo shirt in classic Navy Blue, tailored for lectures, presentations, and committee events. Sizes S–XL. Suggested color option — confirm live stock with PresUniv Store. Temporary concept mockup shown.',
    price: 125000,
    categorySlug: 'apparel',
    imageUrl: '/assets/catalogue/04_tshirt.png',
    imageCrop: 'tee',
    tone: 'Navy Blue',
    colors: ['Navy Blue'],
    sizes: ['S', 'M', 'L', 'XL'],
    stockPerVariant: 12,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: true,
    popularity: 88,
  },
  {
    id: 'prod-pr004',
    skuPrefix: 'PR004',
    name: 'President University Tumbler',
    slug: 'president-university-tumbler',
    description:
      'Insulated stainless steel handled tumbler with President University crest. Available in Cream/White with Red-Navy accents, Navy Blue, Pink, and Dark Green. One size. Temporary concept mockup shown.',
    price: 85000,
    categorySlug: 'drinkware',
    imageUrl: '/assets/catalogue/02_tumbler.png',
    imageCrop: 'tumbler',
    tone: 'Cream/White / Navy / Pink / Dark Green',
    colors: [
      'Cream/White with Red-Navy accents',
      'Navy Blue',
      'Pink',
      'Dark Green',
    ],
    sizes: ['One size'],
    stockPerVariant: 18,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: true,
    popularity: 94,
  },
  {
    id: 'prod-pr005',
    skuPrefix: 'PR005',
    name: 'President University Tote Bag',
    slug: 'president-university-tote-bag',
    description:
      'Structured cream canvas campus tote bag with navy base, reinforced straps, front slip pocket, and red zipper pull detail. One size. Temporary concept mockup shown.',
    price: 65000,
    categorySlug: 'bags',
    imageUrl: '/assets/catalogue/03_tote_bag.png',
    imageCrop: 'jacket',
    tone: 'Cream/White with Navy and Royal Blue accents',
    colors: ['Cream/White with Navy and Royal Blue accents'],
    sizes: ['One size'],
    stockPerVariant: 30,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: true,
    popularity: 91,
  },
  {
    id: 'prod-pr006',
    skuPrefix: 'PR006',
    name: 'President University Lanyard',
    slug: 'president-university-lanyard',
    description:
      'Durable woven campus ID lanyard with metal clasp and matching card holder direction. Available in Navy-Red pattern and Multicolor pattern. One size. Temporary concept mockup shown.',
    price: 25000,
    categorySlug: 'accessories',
    imageUrl: '/assets/catalogue/05_accessories.png',
    imageCrop: 'cap',
    tone: 'Navy-Red pattern / Multicolor pattern',
    colors: ['Navy-Red pattern', 'Multicolor pattern'],
    sizes: ['One size'],
    stockPerVariant: 40,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: true,
    popularity: 86,
  },
  {
    id: 'prod-pr007',
    skuPrefix: 'PR007',
    name: 'President University Keychain',
    slug: 'president-university-keychain',
    description:
      'Metal campus keychain featuring the President University crest emblem. Choose between Navy PU emblem, Red PU emblem, or White crest design. One size. Temporary concept mockup shown.',
    price: 20000,
    categorySlug: 'accessories',
    imageUrl: '/assets/catalogue/05_accessories.png',
    imageCrop: 'cap',
    tone: 'Navy PU / Red PU / White Crest',
    colors: ['Navy PU emblem', 'Red PU emblem', 'White crest design'],
    sizes: ['One size'],
    stockPerVariant: 35,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: false,
    popularity: 79,
  },
  {
    id: 'prod-pr008',
    skuPrefix: 'PR008',
    name: 'President University Enamel Pin',
    slug: 'president-university-enamel-pin',
    description:
      'Polished shield-shaped enamel lapel pin for bags, jackets, and lanyards. Available in Navy, Red, and White crest-style designs. One size. Temporary concept mockup shown.',
    price: 20000,
    categorySlug: 'accessories',
    imageUrl: '/assets/catalogue/05_accessories.png',
    imageCrop: 'cap',
    tone: 'Navy / Red / White',
    colors: ['Navy', 'Red', 'White'],
    sizes: ['One size'],
    stockPerVariant: 35,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: false,
    popularity: 76,
  },
  {
    id: 'prod-pr009',
    skuPrefix: 'PR009',
    name: 'President University Cap',
    slug: 'president-university-cap',
    description:
      'Classic structured campus cap in Navy Blue with adjustable back strap. One size / adjustable. Confirm live model and stock with PresUniv Store. Temporary concept mockup shown.',
    price: 65000,
    categorySlug: 'accessories',
    imageUrl: '/assets/catalogue/05_accessories.png',
    imageCrop: 'cap',
    tone: 'Navy Blue',
    colors: ['Navy Blue'],
    sizes: ['One size / adjustable'],
    stockPerVariant: 25,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: false,
    popularity: 82,
  },
  {
    id: 'prod-pr010',
    skuPrefix: 'PR010',
    name: 'President University Notebook',
    slug: 'president-university-notebook',
    description:
      'Spiral-bound hardcover campus notebook with elastic strap and President University crest. Available in Cream and Navy Blue (suggested variant). One size. Temporary concept mockup shown.',
    price: 35000,
    categorySlug: 'academic-supplies',
    imageUrl: '/assets/catalogue/06_notebook.png',
    imageCrop: 'notebook',
    tone: 'Cream / Navy Blue',
    colors: ['Cream', 'Navy Blue'],
    sizes: ['One size'],
    stockPerVariant: 45,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: true,
    popularity: 84,
  },
  {
    id: 'prod-pr011',
    skuPrefix: 'PR011',
    name: 'President University Stationery Set',
    slug: 'president-university-stationery-set',
    description:
      'Everyday study stationery bundle with coordinated Navy-Red President University accents. Sold as a complete set. Confirm exact contents and live price with the store. Temporary concept mockup shown.',
    price: 25000,
    categorySlug: 'academic-supplies',
    imageUrl: '/assets/catalogue/06_notebook.png',
    imageCrop: 'notebook',
    tone: 'Navy-Red accents',
    colors: ['Navy-Red accents'],
    sizes: ['Set'],
    stockPerVariant: 40,
    status: 'READY STOCK',
    preorderDeadline: null,
    isFeatured: false,
    popularity: 74,
  },
  {
    id: 'prod-pr012',
    skuPrefix: 'PR012',
    name: 'Textbooks and Study Materials',
    slug: 'textbooks-and-study-materials',
    description:
      'Required President University textbooks, course modules, and faculty study materials. Price and availability vary by book title and edition — contact the store team or submit an inquiry to check current stock.',
    price: 0,
    categorySlug: 'academic-supplies',
    imageUrl: '/assets/catalogue/06_notebook.png',
    imageCrop: 'notebook',
    tone: 'Varies by title & edition',
    colors: [],
    sizes: ['Varies'],
    stockPerVariant: 0,
    status: 'PRE-ORDER',
    preorderDeadline: null,
    isFeatured: false,
    popularity: 68,
  },
]

export const CATALOGUE_PRODUCTS: Product[] = rawProducts.map((item) => {
  const category = catBySlug(item.categorySlug)
  const variants =
    item.colors.length > 0
      ? makeVariants(item.id, item.skuPrefix, item.colors, item.sizes, item.stockPerVariant)
      : []
  const totalStock = variants.reduce((sum, v) => sum + v.stock_quantity, 0)
  return {
    id: item.id,
    name: item.name,
    slug: item.slug,
    description: item.description,
    price: item.price,
    category_id: category.id,
    image_url: item.imageUrl,
    image_crop: item.imageCrop,
    tone: item.tone,
    status: item.status,
    preorder_deadline: item.preorderDeadline,
    stock_quantity: totalStock,
    is_featured: item.isFeatured,
    is_active: true,
    popularity_score: item.popularity,
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
    category,
    variants,
  }
})
