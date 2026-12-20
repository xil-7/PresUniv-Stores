import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { EmptyState, ErrorBanner, LoadingState, ProductImage } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { fetchMyOrders } from '@/lib/api'
import {
  formatDate,
  formatIDR,
  getFriendlyError,
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { Order } from '@/types/database'

const TABS = ['All', 'pending', 'processing', 'ready', 'completed', 'cancelled'] as const

export function OrdersPage() {
  usePageMeta('My Orders', 'Track your PresUniv Store orders and payment verification status.')
  const { user } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number]>('All')
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadOrders = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const list = await fetchMyOrders(user.id)
      setOrders(list)
    } catch (err) {
      setError(getFriendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const shown = orders.filter((o) => tab === 'All' || o.order_status === tab)

  return (
    <div className="screen with-nav">
      <div className="mobile-only-topbar">
        <TopBar title="My Orders" />
      </div>

      <main className="content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">ORDER HISTORY</span>
            <h1>My Orders</h1>
          </div>
          <p>{orders.length} total order{orders.length === 1 ? '' : 's'}</p>
        </div>

        <div className="tabs scroll">
          {TABS.map((t) => (
            <button
              type="button"
              className={tab === t ? 'active' : ''}
              onClick={() => setTab(t)}
              key={t}
            >
              {t === 'All' ? 'All' : getOrderStatusLabel(t)}
            </button>
          ))}
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void loadOrders()} />}

        {loading ? (
          <LoadingState message="Loading your orders..." />
        ) : shown.length > 0 ? (
          <div className="orders-grid">
            {shown.map((order) => {
              const firstItem = order.items?.[0]
              const moreCount = Math.max(0, (order.items?.length || 0) - 1)
              return (
                <Link
                  to={`/orders/${order.id}`}
                  className={`order-card ${order.order_status === 'cancelled' ? 'muted' : ''}`}
                  key={order.id}
                >
                  <div className="order-meta">
                    <span>{order.order_reference}</span>
                    <span
                      className={`order-status ${
                        order.order_status === 'completed'
                          ? 'complete'
                          : order.order_status === 'cancelled'
                            ? 'cancelled'
                            : ''
                      }`}
                    >
                      {getOrderStatusLabel(order.order_status).toUpperCase()}
                    </span>
                  </div>
                  <div className="order-product">
                    <ProductImage
                      imageUrl={firstItem?.image_url_snapshot}
                      crop={firstItem?.image_crop_snapshot || 'jacket'}
                      alt={firstItem?.product_name_snapshot || 'Order item'}
                    />
                    <div>
                      <h3>
                        {firstItem?.product_name_snapshot || 'Merchandise order'}
                        {moreCount > 0 ? ` + ${moreCount} more` : ''}
                      </h3>
                      <p>
                        Payment: <b>{getPaymentStatusLabel(order.payment_status)}</b>
                      </p>
                      <small>{formatDate(order.created_at)}</small>
                    </div>
                    <Icon name="arrow" />
                  </div>
                  <div className="order-total">
                    <span>Total payment</span>
                    <b>{formatIDR(order.total_amount)}</b>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon="orders"
            title="No orders found"
            description={
              tab === 'All'
                ? 'You have not placed any orders yet. Start browsing official merchandise.'
                : `You have no ${getOrderStatusLabel(tab).toLowerCase()} orders.`
            }
            actionLabel="Browse Shop"
            actionTo="/shop"
          />
        )}
      </main>
    </div>
  )
}
