import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { EmptyState, LoadingState, Logo, ProductImage } from '@/components/ProductUI'
import { useStore } from '@/contexts/StoreContext'
import { fetchOrderById } from '@/lib/api'
import { formatIDR } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { Order } from '@/types/database'

export function OrderConfirmationPage() {
  usePageMeta('Order Confirmed', 'Your PresUniv Store order has been saved.')
  const { id } = useParams<{ id: string }>()
  const { storeSettings, showToast } = useStore()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) {
      setLoading(false)
      return
    }
    fetchOrderById(id)
      .then(setOrder)
      .catch(() => setOrder(null))
      .finally(() => setLoading(false))
  }, [id])

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text)
    showToast(`${label} copied!`, 'success')
  }

  if (loading) {
    return (
      <div className="screen page-container">
        <LoadingState message="Loading your order confirmation..." />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="screen page-container">
        <EmptyState
          icon="orders"
          title="Order not found"
          description="We could not locate this order confirmation."
          actionLabel="View My Orders"
          actionTo="/orders"
          full
        />
      </div>
    )
  }

  const bankConfigured = Boolean(
    storeSettings.bank_name && storeSettings.bank_account_number && storeSettings.bank_account_name,
  )

  return (
    <div className="screen success-screen">
      <div className="success-wrap">
        <div className="success-top">
          <Logo light />
          <div className="success-check">
            <Icon name="check" size={36} />
          </div>
          <span>ORDER SAVED</span>
          <h1>Thank you, {order.customer_name.split(' ')[0]}!</h1>
          <p>
            Your order has been created and is awaiting manual bank transfer verification.
          </p>
        </div>

        <main className="success-card">
          <div className="reference">
            <span>ORDER REFERENCE</span>
            <div className="ref-copy-row">
              <strong>{order.order_reference}</strong>
              <button
                type="button"
                onClick={() => copyText(order.order_reference, 'Order reference')}
                aria-label="Copy order reference"
              >
                <Icon name="copy" size={16} />
              </button>
            </div>
          </div>

          <div className="bank-box">
            <h3>Bank Transfer Instructions</h3>
            {bankConfigured ? (
              <div className="bank-grid">
                <div>
                  <small>Bank</small>
                  <b>{storeSettings.bank_name}</b>
                </div>
                <div>
                  <small>Account name</small>
                  <b>{storeSettings.bank_account_name}</b>
                </div>
                <div>
                  <small>Account number</small>
                  <div className="ref-copy-row">
                    <b>{storeSettings.bank_account_number}</b>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(storeSettings.bank_account_number, 'Account number')
                      }
                    >
                      <Icon name="copy" size={14} />
                    </button>
                  </div>
                </div>
                <div>
                  <small>Exact amount</small>
                  <b className="text-navy">{formatIDR(order.total_amount)}</b>
                </div>
              </div>
            ) : (
              <p className="bank-unconfigured">
                The administrator has not yet entered bank account credentials in Store Settings.
                Please contact the store team before transferring funds.
              </p>
            )}
            <p className="bank-note">{storeSettings.payment_instructions}</p>
          </div>

          {(order.items ?? []).length > 0 && (
            <div className="confirm-items">
              {(order.items ?? []).map((item) => (
                <article className="mini-order" key={item.id}>
                  <ProductImage
                    imageUrl={item.image_url_snapshot}
                    crop={item.image_crop_snapshot}
                    alt={item.product_name_snapshot}
                  />
                  <div>
                    <b>{item.product_name_snapshot}</b>
                    <p>
                      {item.selected_size !== 'One size' ? `${item.selected_size} · ` : ''}
                      {item.selected_color} · Qty {item.quantity}
                    </p>
                  </div>
                  <strong>{formatIDR(item.total_price)}</strong>
                </article>
              ))}
            </div>
          )}

          <div className="pickup-line">
            <Icon name={order.fulfillment_method === 'pickup' ? 'map' : 'truck'} size={20} />
            <div>
              <small>FULFILLMENT</small>
              <b>
                {order.fulfillment_method === 'pickup'
                  ? `Store Pickup · ${storeSettings.pickup_location}`
                  : `Delivery · ${order.shipping_address}`}
              </b>
            </div>
          </div>

          <Link to={`/orders/${order.id}`} className="primary-wide btn-link-center">
            Upload Payment Proof &amp; Track Order
          </Link>
          <Link to="/shop" className="secondary-wide btn-link-center">
            Continue shopping
          </Link>
          <Link to="/" className="text-button btn-link-center">
            Return to home
          </Link>
        </main>
      </div>
    </div>
  )
}
