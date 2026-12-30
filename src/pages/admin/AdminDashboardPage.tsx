import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@/components/Icons'
import { ErrorBanner, LoadingState, ProductImage } from '@/components/ProductUI'
import { useStore } from '@/contexts/StoreContext'
import {
  adminDeleteCategory,
  adminDeleteProduct,
  adminDeleteVariant,
  adminDeleteVoucher,
  adminFetchAllInquiries,
  adminFetchAllOrders,
  adminFetchDashboardStats,
  adminFetchProfiles,
  adminReviewPaymentProof,
  adminSaveCategory,
  adminSaveProduct,
  adminSaveVariant,
  adminSaveVoucher,
  adminSendNotification,
  adminUpdateInquiry,
  adminUpdateOrderStatus,
  adminUpdateStoreSettings,
  adminUploadProductImage,
  fetchCategories,
  fetchProducts,
  fetchVouchers,
} from '@/lib/api'
import {
  formatDate,
  formatDateTime,
  formatIDR,
  getFriendlyError,
  getInquiryStatusLabel,
  getOrderStatusLabel,
  getPaymentStatusLabel,
  slugify,
} from '@/lib/format'
import { createSignedStorageUrl } from '@/lib/supabase'
import { usePageMeta } from '@/lib/usePageMeta'
import type {
  AdminDashboardStats,
  Category,
  CustomInquiry,
  DiscountType,
  InquiryStatus,
  NotificationType,
  Order,
  OrderStatus,
  Product,
  ProductStatus,
  Profile,
  StoreSettings,
  Voucher,
} from '@/types/database'

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'vouchers'
  | 'inquiries'
  | 'customers'
  | 'settings'

const NAV_ITEMS: { id: AdminTab; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'orders', label: 'Orders & Payments', icon: 'orders' },
  { id: 'products', label: 'Products & Stock', icon: 'box' },
  { id: 'categories', label: 'Categories', icon: 'tag' },
  { id: 'vouchers', label: 'Vouchers', icon: 'ticket' },
  { id: 'inquiries', label: 'Custom Inquiries', icon: 'custom' },
  { id: 'customers', label: 'Customers & Alerts', icon: 'users' },
  { id: 'settings', label: 'Store Settings', icon: 'settings' },
]

export function AdminDashboardPage() {
  usePageMeta('Admin Dashboard', 'PresUniv Store administrator management dashboard.')
  const { showToast, refreshCatalog, refreshSettings, storeSettings } = useStore()

  const [tab, setTab] = useState<AdminTab>('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [inquiries, setInquiries] = useState<CustomInquiry[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(storeSettings)

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [s, o, p, c, v, i, u] = await Promise.all([
        adminFetchDashboardStats(),
        adminFetchAllOrders(),
        fetchProducts(true),
        fetchCategories(true),
        fetchVouchers(true),
        adminFetchAllInquiries(),
        adminFetchProfiles(),
      ])
      setStats(s)
      setOrders(o)
      setProducts(p)
      setCategories(c)
      setVouchers(v)
      setInquiries(i)
      setProfiles(u)
      setSettingsForm(storeSettings)
    } catch (err) {
      setError(getFriendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [storeSettings])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  // --------------------------------------------------------------------------
  // ORDERS & PAYMENT PROOF STATE
  // --------------------------------------------------------------------------
  const [orderFilter, setOrderFilter] = useState('all')
  const [reviewNoteMap, setReviewNoteMap] = useState<Record<string, string>>({})

  const handleOpenProof = async (path: string) => {
    const signed = await createSignedStorageUrl('payment-proofs', path, 900)
    if (signed) window.open(signed, '_blank', 'noopener,noreferrer')
    else showToast('Could not generate receipt URL.', 'error')
  }

  const handleReviewProof = async (proofId: string, decision: 'verified' | 'rejected') => {
    try {
      await adminReviewPaymentProof(proofId, decision, reviewNoteMap[proofId] || '')
      showToast(`Payment proof ${decision}.`, decision === 'verified' ? 'success' : 'info')
      await loadAll()
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await adminUpdateOrderStatus(orderId, status)
      showToast(`Order status updated to ${getOrderStatusLabel(status)}.`, 'success')
      await loadAll()
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  // --------------------------------------------------------------------------
  // PRODUCT FORM STATE
  // --------------------------------------------------------------------------
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [prodName, setProdName] = useState('')
  const [prodSlug, setProdSlug] = useState('')
  const [prodDesc, setProdDesc] = useState('')
  const [prodPrice, setProdPrice] = useState('')
  const [prodCatId, setProdCatId] = useState('')
  const [prodTone, setProdTone] = useState('')
  const [prodStatus, setProdStatus] = useState<ProductStatus>('READY STOCK')
  const [prodDeadline, setProdDeadline] = useState('')
  const [prodStock, setProdStock] = useState('0')
  const [prodCrop, setProdCrop] = useState('jacket')
  const [prodImageUrl, setProdImageUrl] = useState('')
  const [prodFeatured, setProdFeatured] = useState(false)
  const [prodActive, setProdActive] = useState(true)
  const [uploadingProdImg, setUploadingProdImg] = useState(false)
  const [savingProd, setSavingProd] = useState(false)

  // Variant form state
  const [variantProductId, setVariantProductId] = useState('')
  const [varSize, setVarSize] = useState('M')
  const [varColor, setVarColor] = useState('Navy')
  const [varSku, setVarSku] = useState('')
  const [varStock, setVarStock] = useState('10')

  const resetProductForm = () => {
    setEditingProductId(null)
    setProdName('')
    setProdSlug('')
    setProdDesc('')
    setProdPrice('')
    setProdCatId(categories[0]?.id || '')
    setProdTone('')
    setProdStatus('READY STOCK')
    setProdDeadline('')
    setProdStock('0')
    setProdCrop('jacket')
    setProdImageUrl('')
    setProdFeatured(false)
    setProdActive(true)
  }

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id)
    setProdName(p.name)
    setProdSlug(p.slug)
    setProdDesc(p.description)
    setProdPrice(String(p.price))
    setProdCatId(p.category_id)
    setProdTone(p.tone)
    setProdStatus(p.status)
    setProdDeadline(p.preorder_deadline ? p.preorder_deadline.slice(0, 10) : '')
    setProdStock(String(p.stock_quantity))
    setProdCrop(p.image_crop || 'jacket')
    setProdImageUrl(p.image_url || '')
    setProdFeatured(p.is_featured)
    setProdActive(p.is_active)
  }

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingProdImg(true)
    try {
      const url = await adminUploadProductImage(file)
      setProdImageUrl(url)
      showToast('Product image uploaded!', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setUploadingProdImg(false)
    }
  }

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!prodCatId && categories[0]?.id) setProdCatId(categories[0].id)
    setSavingProd(true)
    try {
      await adminSaveProduct({
        id: editingProductId || undefined,
        name: prodName.trim(),
        slug: (prodSlug || slugify(prodName)).trim(),
        description: prodDesc.trim(),
        price: Math.max(0, Number(prodPrice) || 0),
        category_id: prodCatId || categories[0]?.id,
        tone: prodTone.trim(),
        status: prodStatus,
        preorder_deadline: prodStatus === 'PRE-ORDER' && prodDeadline ? new Date(prodDeadline).toISOString() : null,
        stock_quantity: Math.max(0, Number(prodStock) || 0),
        image_crop: prodCrop,
        image_url: prodImageUrl.trim() || null,
        is_featured: prodFeatured,
        is_active: prodActive,
      })
      showToast(editingProductId ? 'Product updated.' : 'Product created.', 'success')
      resetProductForm()
      await Promise.all([loadAll(), refreshCatalog()])
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setSavingProd(false)
    }
  }

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(`Delete "${p.name}"? Existing order snapshots will remain safe.`)) return
    try {
      await adminDeleteProduct(p.id)
      showToast('Product deleted.', 'info')
      await Promise.all([loadAll(), refreshCatalog()])
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!variantProductId || !varSku.trim()) return
    try {
      await adminSaveVariant({
        product_id: variantProductId,
        size: varSize.trim(),
        color: varColor.trim(),
        sku: varSku.trim().toUpperCase(),
        stock_quantity: Math.max(0, Number(varStock) || 0),
        is_active: true,
      })
      setVarSku('')
      showToast('Variant saved.', 'success')
      await Promise.all([loadAll(), refreshCatalog()])
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  // --------------------------------------------------------------------------
  // CATEGORY FORM STATE
  // --------------------------------------------------------------------------
  const [catName, setCatName] = useState('')
  const [catDesc, setCatDesc] = useState('')
  const [catCrop, setCatCrop] = useState('jacket')
  const [catSort, setCatSort] = useState('0')

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await adminSaveCategory({
        name: catName.trim(),
        slug: slugify(catName),
        description: catDesc.trim(),
        image_crop: catCrop,
        sort_order: Number(catSort) || 0,
        is_active: true,
      })
      setCatName('')
      setCatDesc('')
      showToast('Category added.', 'success')
      await Promise.all([loadAll(), refreshCatalog()])
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  // --------------------------------------------------------------------------
  // VOUCHER FORM STATE
  // --------------------------------------------------------------------------
  const [vCode, setVCode] = useState('')
  const [vTitle, setVTitle] = useState('')
  const [vDesc, setVDesc] = useState('')
  const [vType, setVType] = useState<DiscountType>('percentage')
  const [vValue, setVValue] = useState('10')
  const [vMin, setVMin] = useState('100000')
  const [vMax, setVMax] = useState('')
  const [vLimit, setVLimit] = useState('')
  const [vExpires, setVExpires] = useState('')

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await adminSaveVoucher({
        code: vCode.trim().toUpperCase(),
        title: vTitle.trim(),
        description: vDesc.trim(),
        discount_type: vType,
        discount_value: Math.max(0, Number(vValue) || 0),
        min_purchase: Math.max(0, Number(vMin) || 0),
        max_discount: vMax ? Number(vMax) : null,
        usage_limit: vLimit ? Number(vLimit) : null,
        expires_at: vExpires ? new Date(vExpires).toISOString() : null,
        is_active: true,
      })
      setVCode('')
      setVTitle('')
      setVDesc('')
      showToast('Voucher created.', 'success')
      await loadAll()
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  // --------------------------------------------------------------------------
  // INQUIRIES STATE
  // --------------------------------------------------------------------------
  const [inqNoteMap, setInqNoteMap] = useState<Record<string, string>>({})

  const handleOpenInquiryRef = async (path: string) => {
    const signed = await createSignedStorageUrl('custom-references', path, 900)
    if (signed) window.open(signed, '_blank', 'noopener,noreferrer')
    else showToast('Could not load reference file.', 'error')
  }

  const handleUpdateInquiry = async (inq: CustomInquiry, nextStatus: InquiryStatus) => {
    try {
      await adminUpdateInquiry(inq.id, nextStatus, inqNoteMap[inq.id] ?? inq.admin_notes ?? '')
      showToast('Inquiry updated.', 'success')
      await loadAll()
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  // --------------------------------------------------------------------------
  // NOTIFICATIONS STATE
  // --------------------------------------------------------------------------
  const [notifTarget, setNotifTarget] = useState('all')
  const [notifType, setNotifType] = useState<NotificationType>('system')
  const [notifTitle, setNotifTitle] = useState('')
  const [notifMsg, setNotifMsg] = useState('')

  const handleSendNotif = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetIds =
      notifTarget === 'all' ? profiles.map((p) => p.id) : [notifTarget]
    if (targetIds.length === 0) return
    try {
      await adminSendNotification({
        userIds: targetIds,
        title: notifTitle,
        message: notifMsg,
        type: notifType,
      })
      setNotifTitle('')
      setNotifMsg('')
      showToast(`Sent notification to ${targetIds.length} user(s).`, 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  // --------------------------------------------------------------------------
  // SETTINGS SAVE
  // --------------------------------------------------------------------------
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await adminUpdateStoreSettings({
        store_name: settingsForm.store_name,
        bank_name: settingsForm.bank_name,
        bank_account_name: settingsForm.bank_account_name,
        bank_account_number: settingsForm.bank_account_number,
        bank_branch: settingsForm.bank_branch,
        payment_instructions: settingsForm.payment_instructions,
        pickup_location: settingsForm.pickup_location,
        store_hours: settingsForm.store_hours,
        contact_email: settingsForm.contact_email,
        contact_phone: settingsForm.contact_phone,
        instagram_handle: settingsForm.instagram_handle,
        delivery_fee_flat: Math.max(0, Number(settingsForm.delivery_fee_flat) || 0),
      })
      await refreshSettings()
      showToast('Store settings saved.', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  const filteredOrders = orders.filter(
    (o) => orderFilter === 'all' || o.order_status === orderFilter || o.payment_status === orderFilter,
  )

  const activeNavItem = NAV_ITEMS.find((n) => n.id === tab) ?? NAV_ITEMS[0]

  const selectTab = (next: AdminTab) => {
    setTab(next)
    setMobileNavOpen(false)
  }

  return (
    <div className="screen admin-screen">
      <div className="page-container admin-layout">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-head">
            <div className="admin-brand-emblem">
              <img
                src="/assets/presuniv-store-emblem.png"
                alt="PresUniv Store emblem"
                className="logo-emblem-img"
              />
            </div>
            <div className="admin-sidebar-title">
              <b>Admin Panel</b>
              <small>PresUniv Store</small>
            </div>
          </div>

          <button
            type="button"
            className={`admin-mobile-menu-btn ${mobileNavOpen ? 'open' : ''}`}
            aria-expanded={mobileNavOpen}
            aria-controls="admin-nav-panel"
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            <span className="admin-mobile-menu-current">
              <Icon name={activeNavItem.icon} size={18} />
              <span>{activeNavItem.label}</span>
            </span>
            <span className="admin-mobile-menu-toggle">
              <small>{mobileNavOpen ? 'Close' : 'Menu'}</small>
              <Icon name="chevronDown" size={18} />
            </span>
          </button>

          <nav
            id="admin-nav-panel"
            aria-label="Admin navigation"
            className={`admin-nav ${mobileNavOpen ? 'open' : ''}`}
          >
            {NAV_ITEMS.map((item) => (
              <button
                type="button"
                key={item.id}
                className={tab === item.id ? 'active' : ''}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => selectTab(item.id)}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <main className="admin-main">
          <div className="admin-header">
            <div>
              <span className="page-kicker">MANAGEMENT CONSOLE</span>
              <h1>{NAV_ITEMS.find((n) => n.id === tab)?.label}</h1>
            </div>
            <button type="button" className="btn-navy-sm" onClick={() => void loadAll()}>
              Refresh
            </button>
          </div>

          {error && <ErrorBanner message={error} onRetry={() => void loadAll()} />}

          {loading ? (
            <LoadingState message="Loading dashboard data..." />
          ) : (
            <>
              {/* OVERVIEW */}
              {tab === 'overview' && stats && (
                <div className="admin-stack">
                  <div className="kpi-grid">
                    <div className="kpi-card">
                      <span>Verified Sales</span>
                      <strong>{formatIDR(stats.total_sales)}</strong>
                    </div>
                    <div className="kpi-card">
                      <span>Total Orders</span>
                      <strong>{stats.total_orders}</strong>
                    </div>
                    <div className="kpi-card highlight">
                      <span>Pending Payments</span>
                      <strong>{stats.pending_payments}</strong>
                    </div>
                    <div className="kpi-card">
                      <span>Open Inquiries</span>
                      <strong>{stats.open_inquiries}</strong>
                    </div>
                    <div className="kpi-card">
                      <span>Active Products</span>
                      <strong>{stats.active_products}</strong>
                    </div>
                    <div className="kpi-card">
                      <span>Low Stock Items (≤5)</span>
                      <strong>{stats.low_stock_products}</strong>
                    </div>
                    <div className="kpi-card">
                      <span>Pending Revenue</span>
                      <strong>{formatIDR(stats.pending_revenue)}</strong>
                    </div>
                    <div className="kpi-card">
                      <span>Customers</span>
                      <strong>{stats.total_customers}</strong>
                    </div>
                  </div>

                  <section className="admin-card">
                    <h3>Recent Orders</h3>
                    {orders.length === 0 ? (
                      <p className="muted-sm">No orders yet.</p>
                    ) : (
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Reference</th>
                              <th>Customer</th>
                              <th>Total</th>
                              <th>Payment</th>
                              <th>Status</th>
                              <th>Date</th>
                            </tr>
                          </thead>
                          <tbody>
                            {orders.slice(0, 8).map((o) => (
                              <tr key={o.id}>
                                <td><b>{o.order_reference}</b></td>
                                <td>{o.customer_name}</td>
                                <td>{formatIDR(o.total_amount)}</td>
                                <td>{getPaymentStatusLabel(o.payment_status)}</td>
                                <td>{getOrderStatusLabel(o.order_status)}</td>
                                <td>{formatDate(o.created_at)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* ORDERS & PAYMENTS */}
              {tab === 'orders' && (
                <div className="admin-stack">
                  <div className="chip-scroll admin-chips">
                    {[
                      ['all', 'All'],
                      ['awaiting_verification', 'Needs Verification'],
                      ['pending', 'Pending'],
                      ['processing', 'Processing'],
                      ['ready', 'Ready'],
                      ['completed', 'Completed'],
                      ['cancelled', 'Cancelled'],
                    ].map(([k, label]) => (
                      <button
                        type="button"
                        key={k}
                        className={orderFilter === k ? 'selected' : ''}
                        onClick={() => setOrderFilter(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {filteredOrders.length === 0 ? (
                    <section className="admin-card">
                      <p className="muted-sm">No matching orders found.</p>
                    </section>
                  ) : (
                    filteredOrders.map((order) => (
                      <section key={order.id} className="admin-card">
                        <div className="admin-order-top">
                          <div>
                            <b>{order.order_reference}</b>
                            <small>
                              {order.customer_name} · {order.customer_email} · {order.customer_phone}
                            </small>
                            <small>
                              {order.fulfillment_method.toUpperCase()}
                              {order.shipping_address ? ` — ${order.shipping_address}` : ''} ·{' '}
                              {formatDateTime(order.created_at)}
                            </small>
                          </div>
                          <div className="admin-order-controls">
                            <strong>{formatIDR(order.total_amount)}</strong>
                            <select
                              value={order.order_status}
                              onChange={(e) =>
                                void handleOrderStatus(order.id, e.target.value as OrderStatus)
                              }
                            >
                              <option value="pending">Pending</option>
                              <option value="processing">Processing</option>
                              <option value="ready">Ready</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                            <span
                              className={`order-status ${
                                order.payment_status === 'verified'
                                  ? 'complete'
                                  : order.payment_status === 'rejected'
                                    ? 'cancelled'
                                    : ''
                              }`}
                            >
                              {getPaymentStatusLabel(order.payment_status)}
                            </span>
                          </div>
                        </div>

                        <div className="admin-order-items">
                          {(order.items ?? []).map((item) => (
                            <span key={item.id}>
                              {item.quantity}× {item.product_name_snapshot} ({item.selected_size},{' '}
                              {item.selected_color})
                            </span>
                          ))}
                        </div>

                        {(order.payment_proofs ?? []).length > 0 && (
                          <div className="admin-proofs">
                            <h4>Payment Proofs</h4>
                            {(order.payment_proofs ?? []).map((proof) => (
                              <div key={proof.id} className="admin-proof-row">
                                <div>
                                  <b>
                                    {proof.sender_name} · {proof.bank_name} ·{' '}
                                    {formatIDR(proof.amount_reported)}
                                  </b>
                                  <small>
                                    Transfer date: {proof.transfer_date} · Status:{' '}
                                    <b>{proof.status.toUpperCase()}</b>
                                  </small>
                                  <button
                                    type="button"
                                    className="text-link"
                                    onClick={() => void handleOpenProof(proof.storage_path)}
                                  >
                                    Open uploaded receipt →
                                  </button>
                                </div>
                                {proof.status === 'pending' && (
                                  <div className="admin-proof-actions">
                                    <input
                                      placeholder="Reviewer note (optional)"
                                      value={reviewNoteMap[proof.id] || ''}
                                      onChange={(e) =>
                                        setReviewNoteMap((prev) => ({
                                          ...prev,
                                          [proof.id]: e.target.value,
                                        }))
                                      }
                                    />
                                    <div className="admin-proof-btns">
                                      <button
                                        type="button"
                                        className="btn-verify"
                                        onClick={() => void handleReviewProof(proof.id, 'verified')}
                                      >
                                        Verify
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-reject"
                                        onClick={() => void handleReviewProof(proof.id, 'rejected')}
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    ))
                  )}
                </div>
              )}

              {/* PRODUCTS & VARIANTS */}
              {tab === 'products' && (
                <div className="admin-stack">
                  <section className="admin-card">
                    <h3>{editingProductId ? 'Edit Product' : 'Add New Product'}</h3>
                    <form className="admin-form" onSubmit={(e) => void handleSaveProduct(e)}>
                      <div className="admin-form-grid">
                        <label>
                          Product name *
                          <input
                            required
                            value={prodName}
                            onChange={(e) => {
                              setProdName(e.target.value)
                              if (!editingProductId) setProdSlug(slugify(e.target.value))
                            }}
                          />
                        </label>
                        <label>
                          Slug *
                          <input required value={prodSlug} onChange={(e) => setProdSlug(e.target.value)} />
                        </label>
                        <label>
                          Price (IDR) *
                          <input
                            required
                            type="number"
                            min={0}
                            value={prodPrice}
                            onChange={(e) => setProdPrice(e.target.value)}
                          />
                        </label>
                        <label>
                          Category *
                          <select
                            required
                            value={prodCatId || categories[0]?.id || ''}
                            onChange={(e) => setProdCatId(e.target.value)}
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Status
                          <select
                            value={prodStatus}
                            onChange={(e) => setProdStatus(e.target.value as ProductStatus)}
                          >
                            <option value="READY STOCK">READY STOCK</option>
                            <option value="PRE-ORDER">PRE-ORDER</option>
                          </select>
                        </label>
                        <label>
                          Stock quantity
                          <input
                            type="number"
                            min={0}
                            value={prodStock}
                            onChange={(e) => setProdStock(e.target.value)}
                          />
                        </label>
                        <label>
                          Color / Tone
                          <input value={prodTone} onChange={(e) => setProdTone(e.target.value)} placeholder="Navy / Cream" />
                        </label>
                        <label>
                          Fallback sprite crop
                          <select value={prodCrop} onChange={(e) => setProdCrop(e.target.value)}>
                            <option value="jacket">Jacket</option>
                            <option value="tee">Tee</option>
                            <option value="tumbler">Tumbler</option>
                            <option value="cap">Cap</option>
                            <option value="hoodie">Hoodie</option>
                            <option value="notebook">Notebook</option>
                          </select>
                        </label>
                        {prodStatus === 'PRE-ORDER' && (
                          <label>
                            Pre-order deadline
                            <input
                              type="date"
                              value={prodDeadline}
                              onChange={(e) => setProdDeadline(e.target.value)}
                            />
                          </label>
                        )}
                      </div>
                      <label style={{ marginTop: 10 }}>
                        Description
                        <textarea
                          rows={2}
                          value={prodDesc}
                          onChange={(e) => setProdDesc(e.target.value)}
                        />
                      </label>
                      <div className="admin-form-grid" style={{ marginTop: 10 }}>
                        <label>
                          Image URL (or upload below)
                          <input
                            value={prodImageUrl}
                            onChange={(e) => setProdImageUrl(e.target.value)}
                            placeholder="https://..."
                          />
                        </label>
                        <label>
                          Upload product photo
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => void handleProductImageUpload(e)}
                            disabled={uploadingProdImg}
                          />
                        </label>
                      </div>
                      <div className="admin-check-row">
                        <label>
                          <input
                            type="checkbox"
                            checked={prodFeatured}
                            onChange={(e) => setProdFeatured(e.target.checked)}
                          />{' '}
                          Featured on home
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={prodActive}
                            onChange={(e) => setProdActive(e.target.checked)}
                          />{' '}
                          Active (visible in store)
                        </label>
                      </div>
                      <div className="edit-btn-row">
                        {editingProductId && (
                          <button type="button" className="secondary-wide" onClick={resetProductForm}>
                            Cancel Edit
                          </button>
                        )}
                        <button type="submit" className="primary-wide" disabled={savingProd || uploadingProdImg}>
                          {savingProd ? 'Saving...' : editingProductId ? 'Update Product' : 'Create Product'}
                        </button>
                      </div>
                    </form>
                  </section>

                  <section className="admin-card">
                    <h3>Add Product Variant / SKU</h3>
                    <form className="admin-inline-form" onSubmit={(e) => void handleAddVariant(e)}>
                      <select
                        required
                        value={variantProductId}
                        onChange={(e) => setVariantProductId(e.target.value)}
                      >
                        <option value="">Select product...</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <input required value={varSize} onChange={(e) => setVarSize(e.target.value)} placeholder="Size (e.g. M)" />
                      <input required value={varColor} onChange={(e) => setVarColor(e.target.value)} placeholder="Color" />
                      <input required value={varSku} onChange={(e) => setVarSku(e.target.value)} placeholder="SKU" />
                      <input required type="number" min={0} value={varStock} onChange={(e) => setVarStock(e.target.value)} placeholder="Qty" />
                      <button type="submit" className="btn-navy-sm">Add</button>
                    </form>
                  </section>

                  <section className="admin-card">
                    <h3>Catalog ({products.length})</h3>
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Product</th>
                            <th>Price</th>
                            <th>Status</th>
                            <th>Stock</th>
                            <th>Variants</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {products.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <div className="admin-prod-cell">
                                  <ProductImage
                                    imageUrl={p.image_url}
                                    crop={p.image_crop}
                                    alt={p.name}
                                    className="admin-thumb"
                                  />
                                  <div>
                                    <b>{p.name}</b>
                                    <small>{p.category?.name} {!p.is_active ? '(Hidden)' : ''}</small>
                                  </div>
                                </div>
                              </td>
                              <td>{formatIDR(p.price)}</td>
                              <td>{p.status}</td>
                              <td>{p.stock_quantity}</td>
                              <td>
                                <div className="variant-pill-list">
                                  {(p.variants ?? []).map((v) => (
                                    <span key={v.id} className="variant-pill">
                                      {v.size}/{v.color}: {v.stock_quantity}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (window.confirm(`Delete variant ${v.sku}?`)) {
                                            void adminDeleteVariant(v.id).then(() => loadAll())
                                          }
                                        }}
                                        aria-label={`Delete ${v.sku}`}
                                      >
                                        ×
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td>
                                <div className="row-actions">
                                  <button type="button" onClick={() => startEditProduct(p)} aria-label="Edit">
                                    <Icon name="edit" size={16} />
                                  </button>
                                  <button type="button" className="danger" onClick={() => void handleDeleteProduct(p)} aria-label="Delete">
                                    <Icon name="trash" size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* CATEGORIES */}
              {tab === 'categories' && (
                <div className="admin-stack">
                  <section className="admin-card">
                    <h3>Add Category</h3>
                    <form className="admin-inline-form" onSubmit={(e) => void handleSaveCategory(e)}>
                      <input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Category name" />
                      <input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Description" />
                      <select value={catCrop} onChange={(e) => setCatCrop(e.target.value)}>
                        <option value="jacket">Jacket</option>
                        <option value="tee">Tee</option>
                        <option value="tumbler">Tumbler</option>
                        <option value="cap">Cap</option>
                        <option value="hoodie">Hoodie</option>
                        <option value="notebook">Notebook</option>
                      </select>
                      <input type="number" value={catSort} onChange={(e) => setCatSort(e.target.value)} placeholder="Order" />
                      <button type="submit" className="btn-navy-sm">Add</button>
                    </form>
                  </section>
                  <section className="admin-card">
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Slug</th>
                            <th>Description</th>
                            <th>Order</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {categories.map((c) => (
                            <tr key={c.id}>
                              <td><b>{c.name}</b></td>
                              <td>{c.slug}</td>
                              <td>{c.description}</td>
                              <td>{c.sort_order}</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn-reject"
                                  onClick={() => {
                                    if (window.confirm(`Delete category "${c.name}"?`)) {
                                      void adminDeleteCategory(c.id)
                                        .then(() => Promise.all([loadAll(), refreshCatalog()]))
                                        .catch((err) => showToast(getFriendlyError(err), 'error'))
                                    }
                                  }}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* VOUCHERS */}
              {tab === 'vouchers' && (
                <div className="admin-stack">
                  <section className="admin-card">
                    <h3>Create Voucher</h3>
                    <form className="admin-form" onSubmit={(e) => void handleSaveVoucher(e)}>
                      <div className="admin-form-grid">
                        <label>
                          Code *
                          <input required value={vCode} onChange={(e) => setVCode(e.target.value.toUpperCase())} placeholder="PRESUNIV20" />
                        </label>
                        <label>
                          Title *
                          <input required value={vTitle} onChange={(e) => setVTitle(e.target.value)} placeholder="Semester Promo" />
                        </label>
                        <label>
                          Type
                          <select value={vType} onChange={(e) => setVType(e.target.value as DiscountType)}>
                            <option value="percentage">Percentage (%)</option>
                            <option value="fixed">Fixed Amount (IDR)</option>
                            <option value="free_shipping">Free Delivery</option>
                          </select>
                        </label>
                        <label>
                          Discount value *
                          <input required type="number" min={0} value={vValue} onChange={(e) => setVValue(e.target.value)} />
                        </label>
                        <label>
                          Min. purchase (IDR)
                          <input type="number" min={0} value={vMin} onChange={(e) => setVMin(e.target.value)} />
                        </label>
                        <label>
                          Max discount (IDR, optional)
                          <input type="number" min={0} value={vMax} onChange={(e) => setVMax(e.target.value)} />
                        </label>
                        <label>
                          Usage limit (optional)
                          <input type="number" min={1} value={vLimit} onChange={(e) => setVLimit(e.target.value)} />
                        </label>
                        <label>
                          Expires at (optional)
                          <input type="date" value={vExpires} onChange={(e) => setVExpires(e.target.value)} />
                        </label>
                      </div>
                      <label style={{ marginTop: 10 }}>
                        Description
                        <input value={vDesc} onChange={(e) => setVDesc(e.target.value)} />
                      </label>
                      <button type="submit" className="primary-wide" style={{ maxWidth: 220 }}>
                        Create Voucher
                      </button>
                    </form>
                  </section>

                  <section className="admin-card">
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Title</th>
                            <th>Discount</th>
                            <th>Min. Spend</th>
                            <th>Used</th>
                            <th>Expires</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {vouchers.map((v) => (
                            <tr key={v.id}>
                              <td><b>{v.code}</b></td>
                              <td>{v.title}</td>
                              <td>
                                {v.discount_type === 'percentage'
                                  ? `${v.discount_value}%`
                                  : v.discount_type === 'free_shipping'
                                    ? 'Free delivery'
                                    : formatIDR(v.discount_value)}
                              </td>
                              <td>{formatIDR(v.min_purchase)}</td>
                              <td>{v.used_count} / {v.usage_limit ?? '∞'}</td>
                              <td>{formatDate(v.expires_at)}</td>
                              <td>
                                <div className="row-actions">
                                  <button
                                    type="button"
                                    className="btn-navy-sm"
                                    onClick={() =>
                                      void adminSaveVoucher({ ...v, is_active: !v.is_active }).then(() => loadAll())
                                    }
                                  >
                                    {v.is_active ? 'Disable' : 'Enable'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-reject"
                                    onClick={() => {
                                      if (window.confirm(`Delete voucher ${v.code}?`)) {
                                        void adminDeleteVoucher(v.id).then(() => loadAll())
                                      }
                                    }}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* CUSTOM INQUIRIES */}
              {tab === 'inquiries' && (
                <div className="admin-stack">
                  {inquiries.length === 0 ? (
                    <section className="admin-card">
                      <p className="muted-sm">No custom merchandise inquiries yet.</p>
                    </section>
                  ) : (
                    inquiries.map((inq) => (
                      <section key={inq.id} className="admin-card">
                        <div className="admin-order-top">
                          <div>
                            <b>{inq.inquiry_reference} · {inq.merchandise_type} ({inq.quantity} pcs)</b>
                            <small>
                              {inq.customer_name} · {inq.customer_email} · {inq.customer_phone}
                            </small>
                            {(inq.organization || inq.event_name) && (
                              <small>
                                {inq.organization} {inq.event_name ? `— ${inq.event_name}` : ''}
                              </small>
                            )}
                          </div>
                          <select
                            value={inq.status}
                            onChange={(e) =>
                              void handleUpdateInquiry(inq, e.target.value as InquiryStatus)
                            }
                          >
                            {(['new', 'reviewing', 'quoted', 'approved', 'rejected', 'completed'] as const).map(
                              (s) => (
                                <option key={s} value={s}>
                                  {getInquiryStatusLabel(s)}
                                </option>
                              ),
                            )}
                          </select>
                        </div>
                        <p className="admin-inquiry-desc">{inq.description}</p>
                        <small className="muted-sm">
                          Budget: {inq.budget || '—'} · Deadline: {formatDate(inq.deadline)}
                        </small>
                        {inq.reference_image_path && (
                          <button
                            type="button"
                            className="text-link"
                            style={{ display: 'block', marginTop: 8 }}
                            onClick={() => void handleOpenInquiryRef(inq.reference_image_path!)}
                          >
                            Open reference file →
                          </button>
                        )}
                        <div className="admin-proof-actions" style={{ marginTop: 10 }}>
                          <input
                            placeholder="Internal / customer note"
                            value={inqNoteMap[inq.id] ?? inq.admin_notes ?? ''}
                            onChange={(e) =>
                              setInqNoteMap((prev) => ({ ...prev, [inq.id]: e.target.value }))
                            }
                          />
                          <button
                            type="button"
                            className="btn-navy-sm"
                            onClick={() => void handleUpdateInquiry(inq, inq.status)}
                          >
                            Save Note
                          </button>
                        </div>
                      </section>
                    ))
                  )}
                </div>
              )}

              {/* CUSTOMERS & NOTIFICATIONS */}
              {tab === 'customers' && (
                <div className="admin-stack">
                  <section className="admin-card">
                    <h3>Send Customer Notification</h3>
                    <form className="admin-form" onSubmit={(e) => void handleSendNotif(e)}>
                      <div className="admin-form-grid">
                        <label>
                          Recipient
                          <select value={notifTarget} onChange={(e) => setNotifTarget(e.target.value)}>
                            <option value="all">All registered users ({profiles.length})</option>
                            {profiles.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.full_name || u.email} ({u.role})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Type
                          <select value={notifType} onChange={(e) => setNotifType(e.target.value as NotificationType)}>
                            <option value="system">System</option>
                            <option value="orders">Orders</option>
                            <option value="products">Products</option>
                            <option value="promos">Promos</option>
                          </select>
                        </label>
                      </div>
                      <label style={{ marginTop: 10 }}>
                        Title *
                        <input required value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} />
                      </label>
                      <label style={{ marginTop: 10 }}>
                        Message *
                        <textarea required rows={3} value={notifMsg} onChange={(e) => setNotifMsg(e.target.value)} />
                      </label>
                      <button type="submit" className="primary-wide" style={{ maxWidth: 240 }}>
                        Send Notification
                      </button>
                    </form>
                  </section>

                  <section className="admin-card">
                    <h3>Registered Users ({profiles.length})</h3>
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Role</th>
                            <th>Joined</th>
                          </tr>
                        </thead>
                        <tbody>
                          {profiles.map((p) => (
                            <tr key={p.id}>
                              <td><b>{p.full_name || '—'}</b></td>
                              <td>{p.email}</td>
                              <td>{p.phone || '—'}</td>
                              <td>{p.role}</td>
                              <td>{formatDate(p.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* STORE SETTINGS */}
              {tab === 'settings' && (
                <section className="admin-card">
                  <h3>Bank Transfer &amp; Store Configuration</h3>
                  <p className="muted-sm" style={{ marginBottom: 16 }}>
                    Configure your real official bank transfer account here. No account numbers are
                    hardcoded in the frontend source code.
                  </p>
                  <form className="admin-form" onSubmit={(e) => void handleSaveSettings(e)}>
                    <div className="admin-form-grid">
                      <label>
                        Bank name
                        <input
                          value={settingsForm.bank_name}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, bank_name: e.target.value }))
                          }
                          placeholder="e.g. Bank Mandiri / BCA"
                        />
                      </label>
                      <label>
                        Account holder name
                        <input
                          value={settingsForm.bank_account_name}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, bank_account_name: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Account number
                        <input
                          value={settingsForm.bank_account_number}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, bank_account_number: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Branch (optional)
                        <input
                          value={settingsForm.bank_branch}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, bank_branch: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Flat delivery fee (IDR)
                        <input
                          type="number"
                          min={0}
                          value={settingsForm.delivery_fee_flat}
                          onChange={(e) =>
                            setSettingsForm((s) => ({
                              ...s,
                              delivery_fee_flat: Number(e.target.value) || 0,
                            }))
                          }
                        />
                      </label>
                      <label>
                        Pickup location
                        <input
                          value={settingsForm.pickup_location}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, pickup_location: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Store hours
                        <input
                          value={settingsForm.store_hours}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, store_hours: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Instagram handle
                        <input
                          value={settingsForm.instagram_handle}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, instagram_handle: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Contact email
                        <input
                          value={settingsForm.contact_email}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, contact_email: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Contact phone / WhatsApp
                        <input
                          value={settingsForm.contact_phone}
                          onChange={(e) =>
                            setSettingsForm((s) => ({ ...s, contact_phone: e.target.value }))
                          }
                        />
                      </label>
                    </div>
                    <label style={{ marginTop: 12 }}>
                      Payment instructions shown to customers
                      <textarea
                        rows={3}
                        value={settingsForm.payment_instructions}
                        onChange={(e) =>
                          setSettingsForm((s) => ({
                            ...s,
                            payment_instructions: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <button type="submit" className="primary-wide" style={{ maxWidth: 240 }}>
                      Save Store Settings
                    </button>
                  </form>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
