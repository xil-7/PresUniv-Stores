import type { InquiryStatus, OrderStatus, PaymentStatus, Voucher } from '@/types/database'

export const formatIDR = (value: number): string =>
  `Rp${Math.round(Number(value) || 0).toLocaleString('id-ID')}`

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`
  return formatDate(iso)
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function formatVoucherHeadline(v: Voucher): string {
  if (v.discount_type === 'percentage') return `${v.discount_value}% OFF`
  if (v.discount_type === 'free_shipping') return 'FREE DELIVERY'
  return `${formatIDR(v.discount_value)} OFF`
}

export function calculateVoucherDiscount(
  voucher: Voucher,
  subtotal: number,
  shippingFee: number,
): number {
  if (!voucher.is_active) return 0
  if (voucher.expires_at && new Date(voucher.expires_at).getTime() < Date.now()) return 0
  if (voucher.usage_limit !== null && voucher.used_count >= voucher.usage_limit) return 0
  if (subtotal < voucher.min_purchase) return 0

  if (voucher.discount_type === 'percentage') {
    const raw = Math.round(subtotal * (voucher.discount_value / 100))
    return voucher.max_discount !== null ? Math.min(raw, voucher.max_discount) : raw
  }
  if (voucher.discount_type === 'fixed') {
    return Math.min(voucher.discount_value, subtotal)
  }
  return shippingFee
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    pending: 'Pending',
    processing: 'Processing',
    ready: 'Ready',
    completed: 'Completed',
    cancelled: 'Cancelled',
  }
  return map[status]
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  const map: Record<PaymentStatus, string> = {
    unpaid: 'Unpaid',
    awaiting_verification: 'Awaiting Verification',
    verified: 'Verified',
    rejected: 'Rejected',
  }
  return map[status]
}

export function getInquiryStatusLabel(status: InquiryStatus): string {
  const map: Record<InquiryStatus, string> = {
    new: 'New',
    reviewing: 'Reviewing',
    quoted: 'Quoted',
    approved: 'Approved',
    rejected: 'Rejected',
    completed: 'Completed',
  }
  return map[status]
}

export function makeCartKey(productId: string, size: string, color: string): string {
  return `${productId}__${size || 'One size'}__${color || 'Default'}`
}

export function getInitials(name: string | null | undefined, fallback = 'PU'): string {
  if (!name?.trim()) return fallback
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || fallback
}

export function getFriendlyError(error: unknown): string {
  if (!error) return 'Something went wrong. Please try again.'
  if (typeof error === 'string') return error
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return 'Something went wrong. Please try again.'
}
