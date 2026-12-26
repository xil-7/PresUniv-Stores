import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { EmptyState, ProductImage } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useStore } from '@/contexts/StoreContext'
import { createOrder, fetchUserVouchers, fetchVouchers } from '@/lib/api'
import { getShortColorLabel, getSwatchStyle } from '@/lib/colors'
import { calculateVoucherDiscount, formatIDR, getFriendlyError } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { FulfillmentMethod, Voucher } from '@/types/database'

export function CheckoutPage() {
  usePageMeta('Checkout', 'Complete your PresUniv Store order with store pickup or delivery.')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, profile } = useAuth()
  const { items, subtotal, refreshCart } = useCart()
  const { storeSettings, refreshUnreadCount, showToast } = useStore()

  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [email, setEmail] = useState(profile?.email || user?.email || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('pickup')
  const [shippingAddress, setShippingAddress] = useState('')
  const [notes, setNotes] = useState('')

  const [voucherCodeInput, setVoucherCodeInput] = useState(searchParams.get('voucher') || '')
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [usedVoucherIds, setUsedVoucherIds] = useState<string[]>([])
  const [appliedVoucher, setAppliedVoucher] = useState<Voucher | null>(null)
  const [voucherError, setVoucherError] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (profile) {
      if (!fullName && profile.full_name) setFullName(profile.full_name)
      if (!email && profile.email) setEmail(profile.email)
      if (!phone && profile.phone) setPhone(profile.phone)
    }
  }, [profile, fullName, email, phone])

  useEffect(() => {
    fetchVouchers(false)
      .then((list) => {
        setVouchers(list)
        const pre = searchParams.get('voucher')
        if (pre) {
          const found = list.find((v) => v.code.toUpperCase() === pre.toUpperCase())
          if (found) setAppliedVoucher(found)
        }
      })
      .catch(() => {})

    if (user) {
      fetchUserVouchers(user.id)
        .then((uv) =>
          setUsedVoucherIds(uv.filter((x) => x.status === 'used').map((x) => x.voucher_id)),
        )
        .catch(() => {})
    }
  }, [searchParams, user])

  const shippingFee = fulfillment === 'delivery' ? storeSettings.delivery_fee_flat : 0
  const discount = appliedVoucher
    ? calculateVoucherDiscount(appliedVoucher, subtotal, shippingFee)
    : 0
  const total = Math.max(0, subtotal + shippingFee - discount)

  const handleApplyVoucher = () => {
    setVoucherError('')
    const code = voucherCodeInput.trim().toUpperCase()
    if (!code) {
      setAppliedVoucher(null)
      return
    }
    const found = vouchers.find((v) => v.code.toUpperCase() === code)
    if (!found) {
      setAppliedVoucher(null)
      setVoucherError('Voucher code not found or inactive.')
      return
    }
    if (found.expires_at && new Date(found.expires_at).getTime() < Date.now()) {
      setAppliedVoucher(null)
      setVoucherError('This voucher has expired.')
      return
    }
    if (found.usage_limit !== null && found.used_count >= found.usage_limit) {
      setAppliedVoucher(null)
      setVoucherError('This voucher has reached its usage limit.')
      return
    }
    if (usedVoucherIds.includes(found.id)) {
      setAppliedVoucher(null)
      setVoucherError('You have already redeemed this voucher.')
      return
    }
    if (subtotal < found.min_purchase) {
      setAppliedVoucher(null)
      setVoucherError(`Minimum purchase for ${found.code} is ${formatIDR(found.min_purchase)}.`)
      return
    }
    setAppliedVoucher(found)
    showToast(`Voucher ${found.code} applied!`, 'success')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')

    if (items.length === 0) {
      setFormError('Your cart is empty.')
      return
    }
    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.')
      return
    }
    if (!email.includes('@')) {
      setFormError('Please enter a valid email address.')
      return
    }
    if (phone.trim().length < 7) {
      setFormError('Please enter a valid phone number.')
      return
    }
    if (fulfillment === 'delivery' && shippingAddress.trim().length < 8) {
      setFormError('Please enter a complete delivery address.')
      return
    }

    if (items.some((item) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.product_id))) {
      setFormError(
        'Your cart contains local preview items. Run the updated supabase/seed.sql in Supabase SQL Editor and refresh the page before placing a live order.',
      )
      return
    }

    setSubmitting(true)
    try {
      const order = await createOrder({
        items: items.map((item) => ({
          product_id: item.product_id,
          variant_id: item.variant_id,
          selected_size: item.selected_size,
          selected_color: item.selected_color,
          quantity: item.quantity,
        })),
        fulfillment_method: fulfillment,
        customer_name: fullName.trim(),
        customer_email: email.trim(),
        customer_phone: phone.trim(),
        shipping_address: fulfillment === 'delivery' ? shippingAddress.trim() : undefined,
        customer_notes: notes.trim() || undefined,
        voucher_code: appliedVoucher?.code || undefined,
      })
      await Promise.all([refreshCart(), refreshUnreadCount()])
      showToast(`Order ${order.order_reference} created!`, 'success')
      navigate(`/order-confirmation/${order.id}`, { replace: true })
    } catch (err) {
      setFormError(getFriendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (items.length === 0) {
    return (
      <div className="screen">
        <div className="mobile-only-topbar">
          <TopBar title="Checkout" backTo="/cart" showCart={false} />
        </div>
        <main className="content page-container">
          <EmptyState
            icon="cart"
            title="Nothing to check out"
            description="Add merchandise to your cart before proceeding to checkout."
            actionLabel="Browse Shop"
            actionTo="/shop"
            full
          />
        </main>
      </div>
    )
  }

  return (
    <div className="screen checkout-screen">
      <div className="mobile-only-topbar">
        <TopBar title="Checkout" backTo="/cart" showCart={false} />
      </div>

      <main className="content checkout-content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">SECURE ORDER</span>
            <h1>Checkout</h1>
          </div>
          <Link to="/cart" className="text-link">
            ← Back to cart
          </Link>
        </div>

        <form id="checkout-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="two-col-layout">
            <div className="checkout-main-col">
              {formError && (
                <div className="error-banner" role="alert">
                  <Icon name="alert" size={18} />
                  <p>{formError}</p>
                </div>
              )}

              <div className="checkout-step">
                <span>1</span>
                <h2>Customer information</h2>
              </div>
              <div className="form-card">
                <label>
                  Full name *
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                  />
                </label>
                <div className="split-fields">
                  <label>
                    Email *
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@president.ac.id"
                    />
                  </label>
                  <label>
                    Phone number *
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+62 812..."
                    />
                  </label>
                </div>
              </div>

              <div className="checkout-step">
                <span>2</span>
                <h2>Fulfillment method</h2>
              </div>
              <div className="option-grid">
                <button
                  type="button"
                  className={fulfillment === 'pickup' ? 'selected' : ''}
                  onClick={() => setFulfillment('pickup')}
                >
                  <Icon name="shop" />
                  <b>Store pickup</b>
                  <small>Free · {storeSettings.pickup_location.split(',')[0]}</small>
                </button>
                <button
                  type="button"
                  className={fulfillment === 'delivery' ? 'selected' : ''}
                  onClick={() => setFulfillment('delivery')}
                >
                  <Icon name="truck" />
                  <b>Delivery</b>
                  <small>{formatIDR(storeSettings.delivery_fee_flat)} flat fee</small>
                </button>
              </div>

              {fulfillment === 'delivery' && (
                <div className="form-card" style={{ marginTop: 12 }}>
                  <label>
                    Delivery address *
                    <textarea
                      required
                      rows={3}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Dorm / building / street address, city, postal code"
                    />
                  </label>
                </div>
              )}

              <div className="form-card" style={{ marginTop: 12 }}>
                <label>
                  Order notes (optional)
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Pickup preference or special instructions"
                  />
                </label>
              </div>

              <div className="checkout-step">
                <span>3</span>
                <h2>Payment method</h2>
              </div>
              <div className="payment-row static-selected">
                <span className="bank-mark">BT</span>
                <span>
                  <b>Manual bank transfer</b>
                  <small>
                    Transfer instructions and receipt upload are shown immediately after placing
                    your order. Payment is verified manually by the store team.
                  </small>
                </span>
                <i />
              </div>

              <div className="checkout-step">
                <span>4</span>
                <h2>Voucher code</h2>
              </div>
              <div className="form-card">
                <div className="voucher-input-row">
                  <input
                    value={voucherCodeInput}
                    onChange={(e) => setVoucherCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter voucher code (e.g. PRESUNIV10)"
                  />
                  <button type="button" className="btn-navy-sm" onClick={handleApplyVoucher}>
                    Apply
                  </button>
                </div>
                {voucherError && <p className="field-error">{voucherError}</p>}
                {appliedVoucher && (
                  <p className="field-success">
                    Applied <b>{appliedVoucher.code}</b> — {appliedVoucher.title}{' '}
                    <button
                      type="button"
                      className="inline-remove-btn"
                      onClick={() => {
                        setAppliedVoucher(null)
                        setVoucherCodeInput('')
                      }}
                    >
                      Remove
                    </button>
                  </p>
                )}
              </div>
            </div>

            <aside className="summary-aside">
              <div className="checkout-step">
                <span>5</span>
                <h2>Order summary</h2>
              </div>
              <div className="summary-card">
                <div className="checkout-items">
                  {items.map((item) => (
                    <article className="mini-order" key={item.key}>
                      <ProductImage
                        imageUrl={item.product.image_url}
                        crop={item.product.image_crop}
                        alt={item.product.name}
                      />
                      <div>
                        <b>{item.product.name}</b>
                        <p>
                          <i
                            className="swatch-dot-mini"
                            style={{
                              background: getSwatchStyle(item.selected_color).background,
                              borderColor: getSwatchStyle(item.selected_color).borderColor,
                              marginRight: 5,
                              verticalAlign: 'middle',
                            }}
                          />
                          {getShortColorLabel(item.selected_color)} · Size {item.selected_size} · Qty {item.quantity}
                        </p>
                      </div>
                      <strong>{formatIDR(item.product.price * item.quantity)}</strong>
                    </article>
                  ))}
                </div>
                <hr />
                <p>
                  <span>Subtotal</span>
                  <b>{formatIDR(subtotal)}</b>
                </p>
                <p>
                  <span>{fulfillment === 'delivery' ? 'Delivery fee' : 'Store pickup'}</span>
                  <b>{shippingFee ? formatIDR(shippingFee) : 'Free'}</b>
                </p>
                <p>
                  <span>Voucher {appliedVoucher ? `(${appliedVoucher.code})` : ''}</span>
                  <b className="red">{discount ? `−${formatIDR(discount)}` : '—'}</b>
                </p>
                <hr />
                <p className="total">
                  <span>Total</span>
                  <b>{formatIDR(total)}</b>
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="primary-wide desktop-checkout-btn"
                >
                  {submitting ? 'Creating order...' : 'Place order'}
                </button>
                <p className="legal">
                  Prices, voucher eligibility, and stock quantities are validated securely on the
                  server. Your order stays pending until bank transfer proof is verified.
                </p>
              </div>
            </aside>
          </div>
        </form>
      </main>

      <div className="checkout-bar">
        <span>
          <small>TOTAL</small>
          <b>{formatIDR(total)}</b>
        </span>
        <button type="submit" form="checkout-form" disabled={submitting}>
          {submitting ? 'Placing...' : 'Place order'}
        </button>
      </div>
    </div>
  )
}
