export type UserRole = 'customer' | 'admin'
export type ProductStatus = 'READY STOCK' | 'PRE-ORDER'
export type DiscountType = 'percentage' | 'fixed' | 'free_shipping'
export type FulfillmentMethod = 'pickup' | 'delivery'
export type PaymentStatus = 'unpaid' | 'awaiting_verification' | 'verified' | 'rejected'
export type OrderStatus = 'pending' | 'processing' | 'ready' | 'completed' | 'cancelled'
export type ProofStatus = 'pending' | 'verified' | 'rejected'
export type InquiryStatus = 'new' | 'reviewing' | 'quoted' | 'approved' | 'rejected' | 'completed'
export type NotificationType = 'orders' | 'products' | 'promos' | 'system'

export interface Profile {
  id: string
  full_name: string
  email: string
  student_id: string | null
  phone: string
  avatar_url: string | null
  role: UserRole
  created_at: string
  updated_at: string
}

export interface StoreSettings {
  id: number
  store_name: string
  bank_name: string
  bank_account_name: string
  bank_account_number: string
  bank_branch: string
  payment_instructions: string
  pickup_location: string
  store_hours: string
  contact_email: string
  contact_phone: string
  instagram_handle: string
  delivery_fee_flat: number
  updated_at: string
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string
  image_url: string | null
  image_crop: string
  sort_order: number
  is_active: boolean
  created_at: string
}

export interface ProductVariant {
  id: string
  product_id: string
  size: string
  color: string
  sku: string
  stock_quantity: number
  is_active: boolean
  created_at: string
}

export interface Product {
  id: string
  name: string
  slug: string
  description: string
  price: number
  category_id: string
  image_url: string | null
  image_crop: string
  tone: string
  status: ProductStatus
  preorder_deadline: string | null
  stock_quantity: number
  is_featured: boolean
  is_active: boolean
  popularity_score: number
  created_at: string
  updated_at: string
  category?: Category | null
  variants?: ProductVariant[]
}

export interface Voucher {
  id: string
  code: string
  title: string
  description: string
  discount_type: DiscountType
  discount_value: number
  min_purchase: number
  max_discount: number | null
  expires_at: string | null
  usage_limit: number | null
  used_count: number
  is_active: boolean
  created_at: string
}

export interface UserVoucher {
  id: string
  user_id: string
  voucher_id: string
  status: 'claimed' | 'used'
  claimed_at: string
  used_at: string | null
  order_id: string | null
  voucher?: Voucher | null
}

export interface Order {
  id: string
  user_id: string
  order_reference: string
  subtotal: number
  discount_amount: number
  shipping_fee: number
  total_amount: number
  voucher_id: string | null
  voucher_code_snapshot: string | null
  fulfillment_method: FulfillmentMethod
  customer_name: string
  customer_email: string
  customer_phone: string
  shipping_address: string | null
  customer_notes: string | null
  payment_method: 'bank_transfer'
  payment_status: PaymentStatus
  order_status: OrderStatus
  created_at: string
  updated_at: string
  items?: OrderItem[]
  payment_proofs?: PaymentProof[]
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  variant_id: string | null
  product_name_snapshot: string
  selected_size: string
  selected_color: string
  quantity: number
  unit_price: number
  total_price: number
  image_url_snapshot: string | null
  image_crop_snapshot: string
}

export interface PaymentProof {
  id: string
  order_id: string
  user_id: string
  storage_path: string
  amount_reported: number
  sender_name: string
  bank_name: string
  transfer_date: string
  notes: string | null
  status: ProofStatus
  reviewer_notes: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

export interface CartEntry {
  key: string
  id?: string
  product_id: string
  variant_id: string | null
  selected_size: string
  selected_color: string
  quantity: number
  product: Product
}

export interface CustomInquiry {
  id: string
  user_id: string | null
  inquiry_reference: string
  customer_name: string
  customer_email: string
  customer_phone: string
  organization: string | null
  event_name: string | null
  merchandise_type: string
  quantity: number
  budget: string | null
  deadline: string | null
  description: string
  reference_image_path: string | null
  additional_notes: string | null
  status: InquiryStatus
  admin_notes: string | null
  created_at: string
  updated_at: string
}

export interface NotificationItem {
  id: string
  user_id: string
  title: string
  message: string
  type: NotificationType
  related_entity_type: string | null
  related_entity_id: string | null
  is_read: boolean
  created_at: string
}

export interface ProductReview {
  id: string
  product_id: string
  user_id: string
  reviewer_name: string
  rating: number
  comment: string
  created_at: string
}

export interface AdminDashboardStats {
  total_orders: number
  total_sales: number
  pending_revenue: number
  pending_payments: number
  active_products: number
  low_stock_products: number
  open_inquiries: number
  total_customers: number
}
