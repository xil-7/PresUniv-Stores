import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { EmptyState, ErrorBanner, LoadingState } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/api'
import { formatRelativeTime, getFriendlyError } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { NotificationItem } from '@/types/database'

export function NotificationsPage() {
  usePageMeta('Notifications', 'View your PresUniv Store order updates and announcements.')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { refreshUnreadCount, showToast } = useStore()

  const [filter, setFilter] = useState<'all' | 'orders' | 'products' | 'promos' | 'system'>('all')
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError(null)
    try {
      const list = await fetchNotifications(user.id)
      setItems(list)
    } catch (err) {
      setError(getFriendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void load()
  }, [load])

  const unreadCount = items.filter((n) => !n.is_read).length
  const visible = items.filter((n) => filter === 'all' || n.type === filter)

  const handleOpen = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await markNotificationRead(item.id)
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)))
        await refreshUnreadCount()
      } catch {
        // Non-blocking
      }
    }
    if (item.related_entity_type === 'order' && item.related_entity_id) {
      navigate(`/orders/${item.related_entity_id}`)
    } else if (item.related_entity_type === 'product' && item.related_entity_id) {
      navigate(`/product/${item.related_entity_id}`)
    } else if (item.type === 'promos') {
      navigate('/vouchers')
    }
  }

  const handleMarkAll = async () => {
    if (!user || unreadCount === 0) return
    try {
      await markAllNotificationsRead(user.id)
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
      await refreshUnreadCount()
      showToast('All notifications marked as read.', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  return (
    <div className="screen">
      <div className="mobile-only-topbar">
        <TopBar
          title="Notifications"
          backTo="/"
          rightSlot={
            <button type="button" className="mark-read" onClick={() => void handleMarkAll()}>
              Mark all read
            </button>
          }
        />
      </div>

      <main className="content notification-content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">UPDATES &amp; ALERTS</span>
            <h1>Notifications</h1>
          </div>
          {unreadCount > 0 && (
            <button type="button" className="btn-navy-sm" onClick={() => void handleMarkAll()}>
              Mark all read ({unreadCount})
            </button>
          )}
        </div>

        <div className="tabs notification-tabs">
          {(['all', 'orders', 'products', 'promos', 'system'] as const).map((tab) => (
            <button
              type="button"
              className={filter === tab ? 'active' : ''}
              onClick={() => setFilter(tab)}
              key={tab}
            >
              {tab[0].toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {error && <ErrorBanner message={error} onRetry={() => void load()} />}

        {unreadCount > 0 && (
          <div className="notification-summary">
            <span>
              <Icon name="bell" size={17} />
            </span>
            <p>
              <b>{unreadCount} unread update{unreadCount > 1 ? 's' : ''}</b>
              <small>Stay informed about your orders, payments, and store releases.</small>
            </p>
          </div>
        )}

        {loading ? (
          <LoadingState message="Loading notifications..." />
        ) : visible.length > 0 ? (
          <div className="notification-list">
            {visible.map((item) => (
              <button
                type="button"
                className={`notification-item ${!item.is_read ? 'unread' : ''}`}
                key={item.id}
                onClick={() => void handleOpen(item)}
              >
                <span className={`notification-type type-${item.type}`}>
                  <Icon
                    name={
                      item.type === 'orders'
                        ? 'orders'
                        : item.type === 'promos'
                          ? 'ticket'
                          : item.type === 'products'
                            ? 'shop'
                            : 'bell'
                    }
                    size={20}
                  />
                </span>

                <span className="notification-copy">
                  <span className="notification-meta">
                    {item.type}
                    <i /> {formatRelativeTime(item.created_at)}
                  </span>
                  <b>{item.title}</b>
                  <p>{item.message}</p>
                  {(item.related_entity_id || item.type === 'promos') && (
                    <small>
                      {item.related_entity_type === 'order'
                        ? 'View order'
                        : item.related_entity_type === 'product'
                          ? 'View product'
                          : 'View vouchers'}{' '}
                      <Icon name="arrow" size={13} />
                    </small>
                  )}
                </span>
                {!item.is_read && <i className="unread-dot" />}
              </button>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="bell"
            title="No notifications"
            description="Your order confirmations, payment verification updates, and announcements will appear here."
          />
        )}
      </main>
    </div>
  )
}
