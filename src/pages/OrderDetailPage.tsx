import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { EmptyState, ErrorBanner, LoadingState, ProductImage } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import { cancelOwnOrder, fetchOrderById, uploadPaymentProof } from '@/lib/api'
import {
  formatDateTime,
  formatIDR,
  getFriendlyError,
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from '@/lib/format'
import { createSignedStorageUrl } from '@/lib/supabase'
import { usePageMeta } from '@/lib/usePageMeta'
import type { Order } from '@/types/database'

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { storeSettings, refreshUnreadCount, showToast } = useStore()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({})

  // Upload payment proof form state
  const [senderName, setSenderName] = useState('')
  const [bankName, setBankName] = useState('')
  const [amountReported, setAmountReported] = useState('')
  const [transferDate, setTransferDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  usePageMeta(order ? `Order ${order.order_reference}` : 'Order Details')

  const loadOrder = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const data = await fetchOrderById(id)
      setOrder(data)
      if (data) {
        setAmountReported(String(data.total_amount))
        setSenderName(data.customer_name)
        const urls: Record<string, string> = {}
        for (const p of data.payment_proofs ?? []) {
          const signed = await createSignedStorageUrl('payment-proofs', p.storage_path, 1800)
          if (signed) urls[p.id] = signed
        }
        setProofUrls(urls)
      }
    } catch (err) {
      setError(getFriendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void loadOrder()
  }, [loadOrder])

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text)
    showToast(`${label} copied!`, 'success')
  }

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order || !user) return
    if (!proofFile) {
      showToast('Please select a transfer receipt image or PDF.', 'error')
      return
    }
    if (proofFile.size > 5 * 1024 * 1024) {
      showToast('Receipt file must be 5 MB or smaller.', 'error')
      return
    }
    setUploading(true)
    try {
      await uploadPaymentProof({
        orderId: order.id,
        userId: user.id,
        file: proofFile,
        amountReported: Number(amountReported) || order.total_amount,
        senderName,
        bankName,
        transferDate,
        notes,
      })
      setProofFile(null)
      setNotes('')
      showToast('Payment proof submitted for verification!', 'success')
      await Promise.all([loadOrder(), refreshUnreadCount()])
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleCancel = async () => {
    if (!order) return
    if (!window.confirm(`Cancel order ${order.order_reference}? Reserved stock will be released.`)) {
      return
    }
    setCancelling(true)
    try {
      await cancelOwnOrder(order.id)
      showToast('Order cancelled.', 'info')
      await Promise.all([loadOrder(), refreshUnreadCount()])
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return (
      <div className="screen page-container">
        <LoadingState message="Loading order details..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="screen page-container">
        <ErrorBanner message={error} onRetry={() => void loadOrder()} />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="screen page-container">
        <EmptyState
          icon="orders"
          title="Order not found"
          description="You may not have access to view this order."
          actionLabel="Back to My Orders"
          actionTo="/orders"
          full
        />
      </div>
    )
  }

  const steps = ['pending', 'processing', 'ready', 'completed'] as const
  const activeIndex = order.order_status === 'cancelled' ? -1 : steps.indexOf(order.order_status)
  const timeline = [
    {
      title: 'Order placed',
      detail: formatDateTime(order.created_at),
      state: 'done',
    },
    {
      title: 'Payment verification',
      detail: getPaymentStatusLabel(order.payment_status),
      state:
        order.payment_status === 'verified'
          ? 'done'
          : order.payment_status === 'awaiting_verification'
            ? 'current'
            : '',
    },
    {
      title: 'Processing',
      detail: 'Preparing your university merchandise',
      state: activeIndex > 1 ? 'done' : activeIndex === 1 ? 'current' : '',
    },
    {
      title: order.fulfillment_method === 'pickup' ? 'Ready for pickup' : 'Ready for delivery',
      detail:
        order.fulfillment_method === 'pickup'
          ? storeSettings.pickup_location
          : order.shipping_address || 'Delivery address',
      state: activeIndex > 2 ? 'done' : activeIndex === 2 ? 'current' : '',
    },
    {
      title: 'Completed',
      detail: activeIndex === 3 ? 'Thank you for shopping with us!' : '',
      state: activeIndex === 3 ? 'done' : '',
    },
  ]

  const canUploadProof =
    order.order_status !== 'cancelled' && order.payment_status !== 'verified'
  const canCancel = order.order_status === 'pending' && order.payment_status !== 'verified'
  const bankConfigured = Boolean(
    storeSettings.bank_name && storeSettings.bank_account_number && storeSettings.bank_account_name,
  )

  return (
    <div className="screen">
      <div className="mobile-only-topbar">
        <TopBar title="Order Details" backTo="/orders" showCart={false} />
      </div>

      <main className="content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">ORDER {order.order_reference}</span>
            <h1>{getOrderStatusLabel(order.order_status)}</h1>
          </div>
          <Link to="/orders" className="text-link">
            ← All orders
          </Link>
        </div>

        <div className="two-col-layout">
          <div>
            <section className="order-hero">
              <span>ORDER {order.order_reference}</span>
              <h2>{getOrderStatusLabel(order.order_status)}</h2>
              <p>
                Payment status: <b>{getPaymentStatusLabel(order.payment_status)}</b>
              </p>
            </section>

            {order.order_status !== 'cancelled' ? (
              <div className="timeline">
                {timeline.map((step) => (
                  <div className={step.state} key={step.title}>
                    <span>{step.state === 'done' && <Icon name="check" size={14} />}</span>
                    <div>
                      <b>{step.title}</b>
                      <p>{step.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="error-banner" style={{ marginBottom: 20 }}>
                <Icon name="alert" size={18} />
                <p>This order has been cancelled.</p>
              </div>
            )}

            <section className="detail-block">
              <h3>Items</h3>
              <div className="checkout-items">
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
            </section>

            <section className="detail-block">
              <h3>Fulfillment &amp; Customer</h3>
              <div className="pickup-line">
                <Icon name={order.fulfillment_method === 'pickup' ? 'map' : 'truck'} />
                <div>
                  <b>
                    {order.fulfillment_method === 'pickup' ? 'Campus Store Pickup' : 'Delivery'}
                  </b>
                  <p>
                    {order.fulfillment_method === 'pickup'
                      ? storeSettings.pickup_location
                      : order.shipping_address}
                  </p>
                </div>
              </div>
              <p className="muted-sm" style={{ marginTop: 8 }}>
                {order.customer_name} · {order.customer_email} · {order.customer_phone}
              </p>
              {order.customer_notes && (
                <p className="muted-sm" style={{ marginTop: 4 }}>
                  Notes: {order.customer_notes}
                </p>
              )}
            </section>
          </div>

          <aside className="summary-aside">
            <section className="summary-card">
              <h3>Payment Summary</h3>
              <p>
                <span>Subtotal</span>
                <b>{formatIDR(order.subtotal)}</b>
              </p>
              <p>
                <span>{order.fulfillment_method === 'delivery' ? 'Delivery fee' : 'Pickup'}</span>
                <b>{order.shipping_fee ? formatIDR(order.shipping_fee) : 'Free'}</b>
              </p>
              <p>
                <span>Discount {order.voucher_code_snapshot ? `(${order.voucher_code_snapshot})` : ''}</span>
                <b className="red">
                  {order.discount_amount ? `−${formatIDR(order.discount_amount)}` : '—'}
                </b>
              </p>
              <hr />
              <p className="total">
                <span>Total</span>
                <b>{formatIDR(order.total_amount)}</b>
              </p>
            </section>

            {canUploadProof && (
              <section className="payment-proof-panel">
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
                      <small>Transfer note</small>
                      <b>{order.order_reference}</b>
                    </div>
                  </div>
                ) : (
                  <p className="bank-unconfigured">
                    Bank account details are not yet configured by the store administrator. Contact
                    the store team before transferring.
                  </p>
                )}

                <h3 style={{ marginTop: 20 }}>Submit Payment Proof</h3>
                <form className="custom-form" onSubmit={(e) => void handleUploadProof(e)}>
                  <label>
                    Sender account name *
                    <input
                      required
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Name on bank account"
                    />
                  </label>
                  <div className="split-fields">
                    <label>
                      Sender bank *
                      <input
                        required
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. BCA / Mandiri"
                      />
                    </label>
                    <label>
                      Transfer date *
                      <input
                        required
                        type="date"
                        value={transferDate}
                        onChange={(e) => setTransferDate(e.target.value)}
                      />
                    </label>
                  </div>
                  <label style={{ marginTop: 10 }}>
                    Amount transferred (IDR) *
                    <input
                      required
                      type="number"
                      min={1}
                      value={amountReported}
                      onChange={(e) => setAmountReported(e.target.value)}
                    />
                  </label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,application/pdf"
                    hidden
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    className="upload-zone compact"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Icon name="upload" size={22} />
                    <b>{proofFile ? proofFile.name : 'Choose receipt (JPG, PNG, PDF · max 5 MB)'}</b>
                  </button>
                  <label>
                    Notes (optional)
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional transfer note"
                    />
                  </label>
                  <button type="submit" className="primary-wide" disabled={uploading}>
                    {uploading ? 'Uploading...' : 'Submit Payment Proof'}
                  </button>
                </form>
              </section>
            )}

            {(order.payment_proofs ?? []).length > 0 && (
              <section className="detail-block">
                <h3>Submitted Proofs</h3>
                <div className="proof-list">
                  {(order.payment_proofs ?? []).map((proof) => (
                    <div key={proof.id} className="proof-card">
                      <div className="proof-card-top">
                        <b>{proof.sender_name} · {proof.bank_name}</b>
                        <span className={`order-status ${proof.status === 'verified' ? 'complete' : proof.status === 'rejected' ? 'cancelled' : ''}`}>
                          {proof.status.toUpperCase()}
                        </span>
                      </div>
                      <small>
                        {formatIDR(proof.amount_reported)} · {proof.transfer_date}
                      </small>
                      {proof.reviewer_notes && (
                        <p className="muted-sm">Admin note: {proof.reviewer_notes}</p>
                      )}
                      {proofUrls[proof.id] && (
                        <a
                          href={proofUrls[proof.id]}
                          target="_blank"
                          rel="noreferrer"
                          className="text-link"
                        >
                          View uploaded receipt →
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {canCancel && (
              <button
                type="button"
                className="logout-button"
                disabled={cancelling}
                onClick={() => void handleCancel()}
              >
                {cancelling ? 'Cancelling...' : 'Cancel Order'}
              </button>
            )}
          </aside>
        </div>
      </main>
    </div>
  )
}
