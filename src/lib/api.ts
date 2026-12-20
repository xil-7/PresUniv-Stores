import { requireSupabase, supabase } from '@/lib/supabase'
import type {
  AdminDashboardStats,
  Category,
  CustomInquiry,
  FulfillmentMethod,
  InquiryStatus,
  NotificationItem,
  NotificationType,
  Order,
  OrderStatus,
  PaymentProof,
  Product,
  ProductReview,
  ProductVariant,
  Profile,
  StoreSettings,
  UserVoucher,
  Voucher,
} from '@/types/database'

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'PresUniv Store',
  bank_name: '',
  bank_account_name: '',
  bank_account_number: '',
  bank_branch: '',
  payment_instructions:
    'Transfer the exact order total, include your order reference in the transfer note, and upload your receipt on the Order Details page for manual verification.',
  pickup_location: 'President University Building A, Jababeka, Cikarang',
  store_hours: 'Please confirm operating hours with the university store team.',
  contact_email: '',
  contact_phone: '',
  instagram_handle: '@presunivstore',
  delivery_fee_flat: 15000,
  updated_at: new Date().toISOString(),
}

// ----------------------------------------------------------------------------
// PUBLIC CATALOG & SETTINGS
// ----------------------------------------------------------------------------
export async function fetchStoreSettings(): Promise<StoreSettings> {
  if (!supabase) return DEFAULT_SETTINGS
  const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).maybeSingle()
  if (error || !data) return DEFAULT_SETTINGS
  return data as StoreSettings
}

export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  if (!supabase) return []
  let query = supabase.from('categories').select('*').order('sort_order', { ascending: true }).order('name')
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Category[]
}

export async function fetchProducts(includeInactive = false): Promise<Product[]> {
  if (!supabase) return []
  let query = supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*)')
    .order('created_at', { ascending: false })
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Product[]
}

export async function fetchProductById(id: string): Promise<Product | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return (data as Product) ?? null
}

// ----------------------------------------------------------------------------
// FAVORITES
// ----------------------------------------------------------------------------
export async function fetchFavoriteIds(userId: string): Promise<string[]> {
  const client = requireSupabase()
  const { data, error } = await client.from('favorites').select('product_id').eq('user_id', userId)
  if (error) throw error
  return (data ?? []).map((row) => row.product_id as string)
}

export async function addFavorite(userId: string, productId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('favorites').upsert({ user_id: userId, product_id: productId })
  if (error) throw error
}

export async function removeFavorite(userId: string, productId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId)
  if (error) throw error
}

// ----------------------------------------------------------------------------
// VOUCHERS
// ----------------------------------------------------------------------------
export async function fetchVouchers(includeInactive = false): Promise<Voucher[]> {
  if (!supabase) return []
  let query = supabase.from('vouchers').select('*').order('created_at', { ascending: false })
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as Voucher[]
}

export async function fetchUserVouchers(userId: string): Promise<UserVoucher[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('user_vouchers')
    .select('*, voucher:vouchers(*)')
    .eq('user_id', userId)
    .order('claimed_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as UserVoucher[]
}

export async function claimVoucher(voucherId: string): Promise<UserVoucher> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('claim_voucher', { p_voucher_id: voucherId })
  if (error) throw error
  return data as UserVoucher
}

// ----------------------------------------------------------------------------
// ORDERS & PAYMENT PROOFS
// ----------------------------------------------------------------------------
export async function createOrder(params: {
  items: {
    product_id: string
    variant_id: string | null
    selected_size: string
    selected_color: string
    quantity: number
  }[]
  fulfillment_method: FulfillmentMethod
  customer_name: string
  customer_email: string
  customer_phone: string
  shipping_address?: string
  customer_notes?: string
  voucher_code?: string
}): Promise<Order> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('create_order', {
    p_items: params.items,
    p_fulfillment_method: params.fulfillment_method,
    p_customer_name: params.customer_name,
    p_customer_email: params.customer_email,
    p_customer_phone: params.customer_phone,
    p_shipping_address: params.shipping_address || null,
    p_customer_notes: params.customer_notes || null,
    p_voucher_code: params.voucher_code?.trim() || null,
  })
  if (error) throw error
  return data as Order
}

export async function fetchMyOrders(userId: string): Promise<Order[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('orders')
    .select('*, items:order_items(*), payment_proofs(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Order[]
}

export async function fetchOrderById(orderId: string): Promise<Order | null> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('orders')
    .select('*, items:order_items(*), payment_proofs(*)')
    .eq('id', orderId)
    .maybeSingle()
  if (error) throw error
  return (data as Order) ?? null
}

export async function cancelOwnOrder(orderId: string): Promise<Order> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('cancel_own_order', { p_order_id: orderId })
  if (error) throw error
  return data as Order
}

export async function uploadPaymentProof(params: {
  orderId: string
  userId: string
  file: File
  amountReported: number
  senderName: string
  bankName: string
  transferDate: string
  notes?: string
}): Promise<PaymentProof> {
  const client = requireSupabase()
  const ext = params.file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const filePath = `${params.userId}/${params.orderId}-${Date.now()}.${ext}`

  const { error: uploadError } = await client.storage
    .from('payment-proofs')
    .upload(filePath, params.file, { cacheControl: '3600', upsert: false })
  if (uploadError) throw uploadError

  const { data, error } = await client.rpc('submit_payment_proof', {
    p_order_id: params.orderId,
    p_storage_path: filePath,
    p_amount_reported: params.amountReported,
    p_sender_name: params.senderName,
    p_bank_name: params.bankName,
    p_transfer_date: params.transferDate,
    p_notes: params.notes || null,
  })
  if (error) throw error
  return data as PaymentProof
}

// ----------------------------------------------------------------------------
// CUSTOM MERCHANDISE INQUIRIES
// ----------------------------------------------------------------------------
export async function submitCustomInquiry(params: {
  userId: string | null
  customer_name: string
  customer_email: string
  customer_phone: string
  organization?: string
  event_name?: string
  merchandise_type: string
  quantity: number
  budget?: string
  deadline?: string
  description: string
  additional_notes?: string
  referenceFile?: File | null
}): Promise<{ inquiry_reference: string }> {
  const client = requireSupabase()
  let refPath: string | null = null

  if (params.referenceFile) {
    const ext = params.referenceFile.name.split('.').pop()?.toLowerCase() || 'png'
    const folder = params.userId || 'guest'
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const { error: uploadError } = await client.storage
      .from('custom-references')
      .upload(path, params.referenceFile, { cacheControl: '3600', upsert: false })
    if (uploadError) throw uploadError
    refPath = path
  }

  const now = new Date()
  const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase()
  const inquiryRef = `CM-${ym}-${rand}`

  const { error } = await client.from('custom_inquiries').insert({
    user_id: params.userId,
    inquiry_reference: inquiryRef,
    customer_name: params.customer_name.trim(),
    customer_email: params.customer_email.trim(),
    customer_phone: params.customer_phone.trim(),
    organization: params.organization?.trim() || null,
    event_name: params.event_name?.trim() || null,
    merchandise_type: params.merchandise_type,
    quantity: params.quantity,
    budget: params.budget?.trim() || null,
    deadline: params.deadline || null,
    description: params.description.trim(),
    reference_image_path: refPath,
    additional_notes: params.additional_notes?.trim() || null,
  })
  if (error) throw error
  return { inquiry_reference: inquiryRef }
}

export async function fetchMyInquiries(userId: string): Promise<CustomInquiry[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('custom_inquiries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as CustomInquiry[]
}

// ----------------------------------------------------------------------------
// NOTIFICATIONS
// ----------------------------------------------------------------------------
export async function fetchNotifications(userId: string): Promise<NotificationItem[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as NotificationItem[]
}

export async function markNotificationRead(id: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('notifications').update({ is_read: true }).eq('id', id)
  if (error) throw error
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)
  if (error) throw error
}

// ----------------------------------------------------------------------------
// PRODUCT REVIEWS
// ----------------------------------------------------------------------------
export async function fetchProductReviews(productId?: string): Promise<ProductReview[]> {
  if (!supabase) return []
  let query = supabase.from('product_reviews').select('*').order('created_at', { ascending: false })
  if (productId) query = query.eq('product_id', productId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as ProductReview[]
}

export async function upsertProductReview(params: {
  productId: string
  userId: string
  reviewerName: string
  rating: number
  comment: string
}): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('product_reviews').upsert(
    {
      product_id: params.productId,
      user_id: params.userId,
      reviewer_name: params.reviewerName,
      rating: params.rating,
      comment: params.comment.trim(),
    },
    { onConflict: 'product_id,user_id' },
  )
  if (error) throw error
}

// ----------------------------------------------------------------------------
// AVATAR UPLOAD
// ----------------------------------------------------------------------------
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const client = requireSupabase()
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${userId}/avatar-${Date.now()}.${ext}`
  const { error } = await client.storage.from('avatars').upload(path, file, { upsert: true })
  if (error) throw error
  const { data } = client.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}

// ----------------------------------------------------------------------------
// ADMIN OPERATIONS (protected by RLS + RPC is_admin() checks)
// ----------------------------------------------------------------------------
export async function adminFetchDashboardStats(): Promise<AdminDashboardStats> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_get_dashboard_stats')
  if (error) throw error
  return data as AdminDashboardStats
}

export async function adminFetchAllOrders(): Promise<Order[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('orders')
    .select('*, items:order_items(*), payment_proofs(*)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Order[]
}

export async function adminUpdateOrderStatus(orderId: string, status: OrderStatus): Promise<Order> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_update_order_status', {
    p_order_id: orderId,
    p_new_status: status,
  })
  if (error) throw error
  return data as Order
}

export async function adminReviewPaymentProof(
  proofId: string,
  decision: 'verified' | 'rejected',
  reviewerNotes?: string,
): Promise<Order> {
  const client = requireSupabase()
  const { data, error } = await client.rpc('admin_review_payment', {
    p_proof_id: proofId,
    p_decision: decision,
    p_reviewer_notes: reviewerNotes || null,
  })
  if (error) throw error
  return data as Order
}

export async function adminUploadProductImage(file: File): Promise<string> {
  const client = requireSupabase()
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await client.storage.from('product-images').upload(path, file, { upsert: false })
  if (error) throw error
  const { data } = client.storage.from('product-images').getPublicUrl(path)
  return data.publicUrl
}

export async function adminSaveProduct(
  payload: Partial<Product> & { id?: string },
): Promise<Product> {
  const client = requireSupabase()
  const dataToWrite = {
    name: payload.name,
    slug: payload.slug,
    description: payload.description ?? '',
    price: payload.price,
    category_id: payload.category_id,
    image_url: payload.image_url || null,
    image_crop: payload.image_crop || 'jacket',
    tone: payload.tone ?? '',
    status: payload.status ?? 'READY STOCK',
    preorder_deadline: payload.preorder_deadline || null,
    stock_quantity: payload.stock_quantity ?? 0,
    is_featured: payload.is_featured ?? false,
    is_active: payload.is_active ?? true,
  }
  if (payload.id) {
    const { data, error } = await client
      .from('products')
      .update(dataToWrite)
      .eq('id', payload.id)
      .select()
      .single()
    if (error) throw error
    return data as Product
  }
  const { data, error } = await client.from('products').insert(dataToWrite).select().single()
  if (error) throw error
  return data as Product
}

export async function adminDeleteProduct(productId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('products').delete().eq('id', productId)
  if (error) throw error
}

export async function adminSaveVariant(
  payload: Partial<ProductVariant> & { product_id: string },
): Promise<ProductVariant> {
  const client = requireSupabase()
  const row = {
    product_id: payload.product_id,
    size: payload.size || 'One size',
    color: payload.color || 'Default',
    sku: payload.sku,
    stock_quantity: payload.stock_quantity ?? 0,
    is_active: payload.is_active ?? true,
  }
  if (payload.id) {
    const { data, error } = await client
      .from('product_variants')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single()
    if (error) throw error
    return data as ProductVariant
  }
  const { data, error } = await client.from('product_variants').insert(row).select().single()
  if (error) throw error
  return data as ProductVariant
}

export async function adminDeleteVariant(variantId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('product_variants').delete().eq('id', variantId)
  if (error) throw error
}

export async function adminSaveCategory(
  payload: Partial<Category> & { id?: string },
): Promise<Category> {
  const client = requireSupabase()
  const row = {
    name: payload.name,
    slug: payload.slug,
    description: payload.description ?? '',
    image_url: payload.image_url || null,
    image_crop: payload.image_crop || 'jacket',
    sort_order: payload.sort_order ?? 0,
    is_active: payload.is_active ?? true,
  }
  if (payload.id) {
    const { data, error } = await client
      .from('categories')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single()
    if (error) throw error
    return data as Category
  }
  const { data, error } = await client.from('categories').insert(row).select().single()
  if (error) throw error
  return data as Category
}

export async function adminDeleteCategory(categoryId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('categories').delete().eq('id', categoryId)
  if (error) throw error
}

export async function adminSaveVoucher(
  payload: Partial<Voucher> & { id?: string },
): Promise<Voucher> {
  const client = requireSupabase()
  const row = {
    code: payload.code?.trim().toUpperCase(),
    title: payload.title,
    description: payload.description ?? '',
    discount_type: payload.discount_type ?? 'percentage',
    discount_value: payload.discount_value ?? 0,
    min_purchase: payload.min_purchase ?? 0,
    max_discount: payload.max_discount ?? null,
    expires_at: payload.expires_at || null,
    usage_limit: payload.usage_limit ?? null,
    is_active: payload.is_active ?? true,
  }
  if (payload.id) {
    const { data, error } = await client
      .from('vouchers')
      .update(row)
      .eq('id', payload.id)
      .select()
      .single()
    if (error) throw error
    return data as Voucher
  }
  const { data, error } = await client.from('vouchers').insert(row).select().single()
  if (error) throw error
  return data as Voucher
}

export async function adminDeleteVoucher(voucherId: string): Promise<void> {
  const client = requireSupabase()
  const { error } = await client.from('vouchers').delete().eq('id', voucherId)
  if (error) throw error
}

export async function adminFetchAllInquiries(): Promise<CustomInquiry[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('custom_inquiries')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as CustomInquiry[]
}

export async function adminUpdateInquiry(
  id: string,
  status: InquiryStatus,
  adminNotes: string,
): Promise<void> {
  const client = requireSupabase()
  const { error } = await client
    .from('custom_inquiries')
    .update({ status, admin_notes: adminNotes.trim() || null })
    .eq('id', id)
  if (error) throw error
}

export async function adminFetchProfiles(): Promise<Profile[]> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Profile[]
}

export async function adminSendNotification(params: {
  userIds: string[]
  title: string
  message: string
  type: NotificationType
}): Promise<void> {
  const client = requireSupabase()
  const rows = params.userIds.map((userId) => ({
    user_id: userId,
    title: params.title.trim(),
    message: params.message.trim(),
    type: params.type,
  }))
  const { error } = await client.from('notifications').insert(rows)
  if (error) throw error
}

export async function adminUpdateStoreSettings(
  settings: Partial<StoreSettings>,
): Promise<StoreSettings> {
  const client = requireSupabase()
  const { data, error } = await client
    .from('store_settings')
    .upsert({ id: 1, ...settings })
    .select()
    .single()
  if (error) throw error
  return data as StoreSettings
}
