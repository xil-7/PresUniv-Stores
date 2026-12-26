import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { EmptyState, LoadingState, ProductImage } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useStore } from '@/contexts/StoreContext'
import { fetchUserVouchers, fetchVouchers } from '@/lib/api'
import { getShortColorLabel, getSwatchStyle } from '@/lib/colors'
import { calculateVoucherDiscount, formatIDR } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { Voucher } from '@/types/database'

export function CartPage() {
  usePageMeta('My Cart', 'Review items in your PresUniv Store shopping cart.')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { items, itemCount, subtotal, loading, updateQuantity, removeItem } = useCart()
  const { storeSettings, isConfigured } = useStore()
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [usedVoucherIds, setUsedVoucherIds] = useState<string[]>([])
  const [selectedVoucherCode, setSelectedVoucherCode] = useState('')
  const [showVoucherPicker, setShowVoucherPicker] = useState(false)

  useEffect(() => {
    if (!isConfigured) return
    fetchVouchers(false)
      .then(setVouchers)
      .catch(() => {})
    if (user) {
      fetchUserVouchers(user.id)
        .then((list) =>
          setUsedVoucherIds(list.filter((uv) => uv.status === 'used').map((uv) => uv.voucher_id)),
        )
        .catch(() => {})
    }
  }, [isConfigured, user])

  const appliedVoucher = vouchers.find((v) => v.code === selectedVoucherCode) || null
  const discount = appliedVoucher
    ? calculateVoucherDiscount(appliedVoucher, subtotal, storeSettings.delivery_fee_flat)
    : 0
  const estimatedTotal = Math.max(0, subtotal - discount)

  if (loading) {
    return (
      <div className="screen page-container">
        <LoadingState message="Loading your cart..." />
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="screen">
        <div className="mobile-only-topbar">
          <TopBar title="My Cart" backTo="/shop" showCart={false} />
        </div>
        <main className="content page-container">
          <EmptyState
            icon="cart"
            title="Your cart is empty"
            description="Discover official PresUniv apparel, drinkware, accessories, and campus essentials."
            actionLabel="Browse merchandise"
            actionTo="/shop"
            full
          />
        </main>
      </div>
    )
  }

  return (
    <div className="screen cart-screen">
      <div className="mobile-only-topbar">
        <TopBar title="My Cart" backTo="/shop" showCart={false} />
      </div>

      <main className="content cart-content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">SHOPPING BAG</span>
            <h1>My Cart</h1>
          </div>
          <p>
            {itemCount} item{itemCount > 1 ? 's' : ''} in your bag
          </p>
        </div>

        <p className="small-kicker mobile-only-count">
          {itemCount} ITEM{itemCount > 1 ? 'S' : ''} IN YOUR CART
        </p>

        <div className="two-col-layout">
          <div className="cart-list">
            {items.map((item) => {
              const variant = item.product.variants?.find((v) => v.id === item.variant_id)
              const maxStock = variant ? variant.stock_quantity : item.product.stock_quantity
              return (
                <article className="cart-item" key={item.key}>
                  <Link
                    to={`/product/${item.product.id}?color=${encodeURIComponent(item.selected_color)}`}
                    className="cart-product-link"
                    aria-label={`Open ${item.product.name}`}
                  >
                    <ProductImage
                      imageUrl={item.product.image_url}
                      crop={item.product.image_crop}
                      alt={item.product.name}
                    />
                    <div>
                      <span
                        className={`stock-tag static ${
                          item.product.status === 'PRE-ORDER' ? 'pre' : ''
                        }`}
                      >
                        {item.product.status}
                      </span>
                      <h3>{item.product.name}</h3>
                      <div className="cart-variant-chips">
                        <span className="cart-variant-chip">
                          <i
                            className="swatch-dot-mini"
                            style={{
                              background: getSwatchStyle(item.selected_color).background,
                              borderColor: getSwatchStyle(item.selected_color).borderColor,
                            }}
                          />
                          {getShortColorLabel(item.selected_color)}
                        </span>
                        <span className="cart-variant-chip">
                          Size: {item.selected_size}
                        </span>
                        <span className="cart-variant-chip">
                          Qty: {item.quantity}
                        </span>
                      </div>
                      <strong>{formatIDR(item.product.price * item.quantity)}</strong>
                      <small>
                        {formatIDR(item.product.price)} each · {maxStock > 0 ? `${maxStock} in stock` : 'Out of stock'}
                      </small>
                    </div>
                  </Link>
                  <button
                    type="button"
                    className="remove"
                    onClick={() => void removeItem(item.key)}
                    aria-label={`Remove ${item.product.name}`}
                  >
                    <Icon name="close" size={18} />
                  </button>
                  <div className="stepper">
                    <button
                      type="button"
                      onClick={() => void updateQuantity(item.key, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      aria-label="Decrease quantity"
                    >
                      <Icon name="minus" size={14} />
                    </button>
                    <b>{item.quantity}</b>
                    <button
                      type="button"
                      onClick={() => void updateQuantity(item.key, item.quantity + 1)}
                      disabled={item.quantity >= maxStock}
                      aria-label="Increase quantity"
                    >
                      <Icon name="plus" size={14} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          <aside className="summary-aside">
            <button
              type="button"
              className={`apply-voucher ${appliedVoucher ? 'applied' : ''}`}
              onClick={() => setShowVoucherPicker((s) => !s)}
            >
              <span>
                <Icon name={appliedVoucher ? 'check' : 'ticket'} />
                <span>
                  <b>
                    {appliedVoucher ? `${appliedVoucher.code} selected` : 'Apply a voucher'}
                  </b>
                  <small>
                    {appliedVoucher
                      ? appliedVoucher.title
                      : `${vouchers.filter((v) => !usedVoucherIds.includes(v.id)).length} vouchers available`}
                  </small>
                </span>
              </span>
              <Icon name="arrow" size={18} />
            </button>

            {showVoucherPicker && (
              <div className="voucher-picker-panel">
                {vouchers.length === 0 ? (
                  <p className="muted-sm">No active vouchers available right now.</p>
                ) : (
                  vouchers.map((v) => {
                    const used = usedVoucherIds.includes(v.id)
                    const eligible = subtotal >= v.min_purchase && !used
                    const selected = selectedVoucherCode === v.code
                    return (
                      <button
                        type="button"
                        key={v.id}
                        disabled={!eligible && !selected}
                        className={`voucher-pick-item ${selected ? 'selected' : ''}`}
                        onClick={() => {
                          setSelectedVoucherCode(selected ? '' : v.code)
                          setShowVoucherPicker(false)
                        }}
                      >
                        <div>
                          <b>{v.code}</b>
                          <small>{v.title} · Min. {formatIDR(v.min_purchase)}</small>
                          {used && <span className="text-danger">Already used</span>}
                          {!used && subtotal < v.min_purchase && (
                            <span className="muted-sm">
                              Add {formatIDR(v.min_purchase - subtotal)} more
                            </span>
                          )}
                        </div>
                        <span>{selected ? 'Remove' : 'Apply'}</span>
                      </button>
                    )
                  })
                )}
              </div>
            )}

            <section className="summary-card">
              <h3>Order summary</h3>
              <p>
                <span>Subtotal</span>
                <b>{formatIDR(subtotal)}</b>
              </p>
              <p>
                <span>Voucher discount</span>
                <b className="red">{discount ? `−${formatIDR(discount)}` : '—'}</b>
              </p>
              <hr />
              <p className="total">
                <span>Estimated total</span>
                <b>{formatIDR(estimatedTotal)}</b>
              </p>
              <button
                type="button"
                className="primary-wide desktop-checkout-btn"
                onClick={() =>
                  navigate(
                    selectedVoucherCode
                      ? `/checkout?voucher=${encodeURIComponent(selectedVoucherCode)}`
                      : '/checkout',
                  )
                }
              >
                Proceed to checkout
              </button>
              <Link to="/shop" className="secondary-wide btn-link-center">
                Continue shopping
              </Link>
            </section>
            <p className="prototype-note">
              Final prices, vouchers, and delivery fees are verified securely at checkout.
            </p>
          </aside>
        </div>
      </main>

      <div className="checkout-bar">
        <span>
          <small>TOTAL</small>
          <b>{formatIDR(estimatedTotal)}</b>
        </span>
        <button
          type="button"
          onClick={() =>
            navigate(
              selectedVoucherCode
                ? `/checkout?voucher=${encodeURIComponent(selectedVoucherCode)}`
                : '/checkout',
            )
          }
        >
          Proceed to checkout <Icon name="arrow" size={17} />
        </button>
      </div>
    </div>
  )
}
