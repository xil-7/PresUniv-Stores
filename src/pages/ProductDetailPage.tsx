import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import {
  EmptyState,
  LoadingState,
  ProductCard,
  ProductImage,
  SectionHead,
} from '@/components/ProductUI'
import { useCart } from '@/contexts/CartContext'
import { useStore } from '@/contexts/StoreContext'
import { fetchProductById, fetchProductReviews } from '@/lib/api'
import { formatDate, formatIDR, getFriendlyError } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { Product, ProductReview } from '@/types/database'

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { products, favoriteIds, toggleFavorite, showToast } = useStore()
  const { addItem } = useCart()

  const cached = products.find((p) => p.id === id) || null
  const [product, setProduct] = useState<Product | null>(cached)
  const [loading, setLoading] = useState(!cached)
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [size, setSize] = useState('')
  const [color, setColor] = useState('')
  const [qty, setQty] = useState(1)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [showSizeGuide, setShowSizeGuide] = useState(false)

  usePageMeta(
    product?.name || 'Product Details',
    product?.description || 'Explore PresUniv Store merchandise details, sizes, colors, and stock availability.',
  )

  useEffect(() => {
    if (!id) return
    let active = true
    const fromCache = products.find((p) => p.id === id)
    if (fromCache) {
      setProduct(fromCache)
      setLoading(false)
    } else {
      setLoading(true)
    }

    fetchProductById(id)
      .then((fetched) => {
        if (active && fetched) setProduct(fetched)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })

    fetchProductReviews(id)
      .then((list) => {
        if (active) setReviews(list)
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [id, products])

  const activeVariants = useMemo(
    () => (product?.variants ?? []).filter((v) => v.is_active),
    [product],
  )

  const sizes = useMemo(
    () => Array.from(new Set(activeVariants.map((v) => v.size))),
    [activeVariants],
  )

  const colors = useMemo(
    () => Array.from(new Set(activeVariants.map((v) => v.color))),
    [activeVariants],
  )

  useEffect(() => {
    if (!product) return
    if (activeVariants.length > 0) {
      if (sizes.length === 1) setSize(sizes[0])
      else if (size && !sizes.includes(size)) setSize('')
      if (!color || !colors.includes(color)) setColor(colors[0] || product.tone || 'Default')
    } else {
      setSize('One size')
      setColor(product.tone || 'Default')
    }
  }, [product, activeVariants.length, sizes, colors, color, size])

  const selectedVariant = useMemo(() => {
    if (activeVariants.length === 0) return null
    return (
      activeVariants.find(
        (v) => v.size === (size || sizes[0]) && v.color === (color || colors[0]),
      ) || null
    )
  }, [activeVariants, size, color, sizes, colors])

  const availableStock = selectedVariant
    ? selectedVariant.stock_quantity
    : product?.stock_quantity ?? 0
  const isApparel = product?.category?.slug === 'apparel' || sizes.length > 1
  const isFav = product ? favoriteIds.includes(product.id) : false
  const outOfStock = availableStock <= 0

  const related = useMemo(
    () =>
      products
        .filter((p) => p.id !== product?.id && p.category_id === product?.category_id)
        .slice(0, 4),
    [products, product],
  )

  const handleAddToCart = async () => {
    if (!product) return
    if (sizes.length > 1 && !size) {
      setError('Please choose a size before adding to cart.')
      return
    }
    if (availableStock <= 0) {
      setError('This selection is currently out of stock.')
      return
    }
    if (qty > availableStock) {
      setError(`Only ${availableStock} item${availableStock === 1 ? '' : 's'} left in stock.`)
      return
    }
    setError('')
    setAdding(true)
    try {
      await addItem({
        product,
        variant: selectedVariant,
        size: size || 'One size',
        color: color || product.tone || 'Default',
        quantity: qty,
      })
      navigate('/cart')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setAdding(false)
    }
  }

  if (loading) {
    return (
      <div className="screen page-container">
        <LoadingState message="Loading product details..." />
      </div>
    )
  }

  if (!product) {
    return (
      <div className="screen page-container">
        <EmptyState
          icon="box"
          title="Product not found"
          description="This item may have been removed or is currently unavailable."
          actionLabel="Back to Shop"
          actionTo="/shop"
          full
        />
      </div>
    )
  }

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null

  return (
    <div className="screen detail-screen">
      <div className="page-container detail-page-wrap">
        <div className="breadcrumb-bar">
          <Link to="/">Home</Link>
          <span>/</span>
          <Link to="/shop">Shop</Link>
          {product.category && (
            <>
              <span>/</span>
              <Link to={`/shop?category=${encodeURIComponent(product.category.slug)}`}>
                {product.category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="current">{product.name}</span>
        </div>

        <div className="detail-layout">
          <div className="detail-media">
            <ProductImage
              imageUrl={product.image_url}
              crop={product.image_crop}
              alt={product.name}
            />
            <button
              type="button"
              className="floating-back"
              onClick={() => navigate(-1)}
              aria-label="Go back"
            >
              <Icon name="back" />
            </button>
            <button
              type="button"
              className={`floating-heart ${isFav ? 'fav-active' : ''}`}
              onClick={() => void toggleFavorite(product.id)}
              aria-label={isFav ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Icon name="heart" fill={isFav ? 'currentColor' : 'none'} />
            </button>
          </div>

          <main className="detail-copy">
            <div className="detail-title-row">
              <div>
                <div className="detail-tag-row">
                  <span
                    className={`stock-tag static ${
                      outOfStock ? 'out' : product.status === 'PRE-ORDER' ? 'pre' : ''
                    }`}
                  >
                    {outOfStock ? 'OUT OF STOCK' : product.status}
                  </span>
                  {avgRating && (
                    <span className="rating-chip">
                      ★ {avgRating} ({reviews.length})
                    </span>
                  )}
                </div>
                <h1>{product.name}</h1>
                <p>{product.category?.name || 'Official PresUniv Store Collection'}</p>
              </div>
              <strong>{formatIDR(product.price)}</strong>
            </div>

            {product.status === 'PRE-ORDER' && (
              <div className="deadline">
                <Icon name="orders" size={18} />
                <span>
                  <b>
                    Pre-order{' '}
                    {product.preorder_deadline
                      ? `closes ${formatDate(product.preorder_deadline)}`
                      : 'batch open'}
                  </b>
                  <small>Ships or ready for pickup after batch production completes</small>
                </span>
              </div>
            )}

            <div className="detail-section">
              <SectionHead title="Description" />
              <p>{product.description || 'Designed for everyday campus life with premium materials and clean collegiate detailing.'}</p>
            </div>

            {sizes.length > 0 && (sizes.length > 1 || isApparel) && (
              <div className="detail-section">
                <div className="size-guide-heading">
                  <SectionHead title="Select size" />
                  <button
                    type="button"
                    className="size-guide-link"
                    onClick={() => setShowSizeGuide(true)}
                  >
                    Size guide <Icon name="arrow" size={14} />
                  </button>
                </div>
                <div className="variant-row">
                  {sizes.map((s) => {
                    const variantForSize = activeVariants.find(
                      (v) => v.size === s && (!color || v.color === color),
                    )
                    const soldOut = variantForSize ? variantForSize.stock_quantity <= 0 : false
                    return (
                      <button
                        type="button"
                        key={s}
                        disabled={soldOut}
                        className={`${size === s ? 'selected' : ''} ${soldOut ? 'sold-out' : ''}`}
                        onClick={() => {
                          setSize(s)
                          setError('')
                          if (variantForSize && qty > variantForSize.stock_quantity) {
                            setQty(Math.max(1, variantForSize.stock_quantity))
                          }
                        }}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="detail-section">
              <SectionHead title="Color" />
              <div className="color-row">
                {(colors.length > 0 ? colors : [product.tone || 'Default']).map((c) => (
                  <button
                    type="button"
                    key={c}
                    className={`color-option-chip ${color === c ? 'selected' : ''}`}
                    onClick={() => {
                      setColor(c)
                      setError('')
                    }}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="stock-availability-row">
              <span>Availability</span>
              <b className={outOfStock ? 'text-danger' : 'text-success'}>
                {outOfStock
                  ? 'Out of stock'
                  : availableStock <= 5
                    ? `Low stock (${availableStock} left)`
                    : `${availableStock} available`}
              </b>
            </div>

            <div className="quantity-line">
              <span>Quantity</span>
              <div className="stepper">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1}
                  aria-label="Decrease quantity"
                >
                  <Icon name="minus" size={16} />
                </button>
                <b>{qty}</b>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, availableStock), q + 1))}
                  disabled={outOfStock || qty >= availableStock}
                  aria-label="Increase quantity"
                >
                  <Icon name="plus" size={16} />
                </button>
              </div>
            </div>

            {error && <p className="field-error">{error}</p>}

            <div className="desktop-detail-cta">
              <button
                type="button"
                className={`wishlist-action ${isFav ? 'fav-active' : ''}`}
                onClick={() => void toggleFavorite(product.id)}
                aria-label="Toggle wishlist"
              >
                <Icon name="heart" fill={isFav ? 'currentColor' : 'none'} />
              </button>
              <button
                type="button"
                className="primary"
                disabled={outOfStock || adding}
                onClick={() => void handleAddToCart()}
              >
                {outOfStock
                  ? 'Out of stock'
                  : adding
                    ? 'Adding...'
                    : `Add to cart · ${formatIDR(product.price * qty)}`}
              </button>
            </div>
          </main>
        </div>

        {reviews.length > 0 && (
          <section className="detail-reviews-section">
            <SectionHead title={`Customer Reviews (${reviews.length})`} action="Write review" to="/help" />
            <div className="reviews-grid">
              {reviews.slice(0, 4).map((r) => (
                <article key={r.id} className="review-card-clean">
                  <div className="review-card-head">
                    <b>{r.reviewer_name}</b>
                    <span className="future-stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                  </div>
                  <p>{r.comment}</p>
                  <small>{formatDate(r.created_at)}</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="related-section">
            <SectionHead title="You may also like" action="View all" to="/shop" />
            <div className="product-grid">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile sticky action bar */}
      <div className="sticky-action">
        <button
          type="button"
          className={`wishlist-action ${isFav ? 'fav-active' : ''}`}
          onClick={() => void toggleFavorite(product.id)}
          aria-label="Toggle wishlist"
        >
          <Icon name="heart" fill={isFav ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className="primary"
          disabled={outOfStock || adding}
          onClick={() => void handleAddToCart()}
        >
          {outOfStock
            ? 'Out of stock'
            : adding
              ? 'Adding...'
              : `Add to cart · ${formatIDR(product.price * qty)}`}
        </button>
      </div>

      {showSizeGuide && (
        <div className="size-guide-overlay" onClick={() => setShowSizeGuide(false)}>
          <div className="size-guide-modal" onClick={(e) => e.stopPropagation()}>
            <div className="size-guide-modal-header">
              <div>
                <span>FIND YOUR PERFECT FIT</span>
                <h2>Size Guide</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label="Close size guide"
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <p>Use this measurement chart as a guide when selecting apparel sizes.</p>
            <div className="future-table-wrap">
              <table className="future-table">
                <thead>
                  <tr>
                    <th>Size</th>
                    <th>Chest</th>
                    <th>Length</th>
                    <th>Shoulder</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['S', '48 cm', '66 cm', '42 cm'],
                    ['M', '51 cm', '69 cm', '44 cm'],
                    ['L', '54 cm', '72 cm', '46 cm'],
                    ['XL', '57 cm', '75 cm', '48 cm'],
                  ].map((row) => (
                    <tr key={row[0]}>
                      {row.map((value) => (
                        <td key={value}>{value}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <small>* Standard unisex measurements; actual garment dimensions may vary slightly.</small>
            <button
              type="button"
              className="future-primary"
              onClick={() => setShowSizeGuide(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
