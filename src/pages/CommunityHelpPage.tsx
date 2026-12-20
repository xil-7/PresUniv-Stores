import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { ProductImage } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import { fetchProductReviews, upsertProductReview } from '@/lib/api'
import { formatDate, formatIDR, getFriendlyError, getInitials } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { ProductReview } from '@/types/database'

export function CommunityHelpPage() {
  usePageMeta('Community & Help', 'Product reviews, size guide, specifications, and frequently asked questions.')
  const { user, profile } = useAuth()
  const { products, storeSettings, isConfigured, showToast } = useStore()

  const [selectedProductId, setSelectedProductId] = useState('')
  const [reviews, setReviews] = useState<ProductReview[]>([])
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [activeFAQ, setActiveFAQ] = useState<number | null>(0)

  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id)
    }
  }, [products, selectedProductId])

  useEffect(() => {
    if (!isConfigured || !selectedProductId) return
    fetchProductReviews(selectedProductId)
      .then(setReviews)
      .catch(() => setReviews([]))
  }, [isConfigured, selectedProductId])

  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0] || null
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '—'

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !selectedProduct) {
      showToast('Please log in to submit a review.', 'info')
      return
    }
    if (rating < 1 || !comment.trim()) return
    setSubmitting(true)
    try {
      await upsertProductReview({
        productId: selectedProduct.id,
        userId: user.id,
        reviewerName: profile?.full_name || user.email?.split('@')[0] || 'PresUnivers',
        rating,
        comment,
      })
      const updated = await fetchProductReviews(selectedProduct.id)
      setReviews(updated)
      setRating(0)
      setComment('')
      showToast('Thank you! Your review has been published.', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const faqs = [
    {
      q: 'How can I place an order?',
      a: 'Browse the Shop catalog, pick your preferred size and color, add items to your cart, and complete Checkout. Orders are saved immediately in our database.',
    },
    {
      q: 'How do payments work?',
      a: 'We currently use verified manual bank transfer. After placing your order, follow the bank instructions on the confirmation or order details page and upload your receipt for administrator verification.',
    },
    {
      q: 'How can I track my order?',
      a: 'Open My Orders and select your order to see live status updates (Pending, Processing, Ready, Completed) and your payment verification status.',
    },
    {
      q: 'Can I request custom merchandise for a club or event?',
      a: 'Yes! Visit the Custom Merch page to submit your quantity, deadline, description, and design reference image.',
    },
    {
      q: 'Where is the pickup location?',
      a: `${storeSettings.pickup_location}. Operating hours: ${storeSettings.store_hours}.`,
    },
  ]

  return (
    <div className="screen">
      <div className="mobile-only-topbar">
        <TopBar title="Community & Help" backTo="/profile" />
      </div>

      <main className="content future-content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">CUSTOMER EXPERIENCE</span>
            <h1>Community &amp; Help</h1>
          </div>
        </div>

        <div className="help-grid">
          <section className="future-section">
            <div className="future-kicker">REVIEWS &amp; RATINGS</div>
            <h2>Customer Reviews</h2>
            <p className="future-description">
              Read real customer feedback or share your experience with official PresUniv merchandise.
            </p>

            {selectedProduct && (
              <>
                <div className="future-product-select">
                  <label>Choose a product</label>
                  <select
                    value={selectedProduct.id}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="future-rating-summary">
                  <div>
                    <strong>{avgRating}</strong>
                    <div className="future-stars">
                      {reviews.length > 0 ? '★★★★★' : '☆☆☆☆☆'}
                    </div>
                    <small>{reviews.length} review{reviews.length === 1 ? '' : 's'}</small>
                  </div>
                  <div className="future-rating-bars">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviews.filter((r) => r.rating === star).length
                      const pct = reviews.length ? Math.round((count / reviews.length) * 100) : 0
                      return (
                        <div key={star}>
                          <span>{star}</span>
                          <div>
                            <i style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <form className="future-review-card" onSubmit={(e) => void handleSubmitReview(e)}>
                  <b>Write a review</b>
                  <p>
                    {user
                      ? 'Share your thoughts about this item.'
                      : 'Log in to publish a product review.'}
                  </p>
                  <div className="future-rating-input">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        type="button"
                        key={n}
                        className={rating >= n ? 'active' : ''}
                        onClick={() => setRating(n)}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="How is the quality, sizing, and finish?"
                  />
                  {user ? (
                    <button
                      type="submit"
                      className="future-primary"
                      disabled={submitting || rating === 0 || !comment.trim()}
                    >
                      {submitting ? 'Submitting...' : 'Submit Review'}
                    </button>
                  ) : (
                    <Link to="/login" className="future-primary btn-link-center">
                      Log in to Review
                    </Link>
                  )}
                </form>

                {reviews.length > 0 ? (
                  reviews.map((r) => (
                    <div className="future-existing-review" key={r.id}>
                      <div className="future-avatar">{getInitials(r.reviewer_name)}</div>
                      <div>
                        <b>{r.reviewer_name}</b>
                        <div className="future-stars">
                          {'★'.repeat(r.rating)}
                          {'☆'.repeat(5 - r.rating)}
                        </div>
                        <p>{r.comment}</p>
                        <small>{formatDate(r.created_at)}</small>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted-sm" style={{ marginTop: 14 }}>
                    No reviews yet for this product. Be the first to review it!
                  </p>
                )}
              </>
            )}
          </section>

          <div className="help-side-col">
            <section className="future-section">
              <div className="future-kicker">FIND YOUR FIT</div>
              <h2>Size Guide</h2>
              <p className="future-description">
                Reference measurements for standard unisex campus apparel.
              </p>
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
            </section>

            {selectedProduct && (
              <section className="future-section">
                <div className="future-kicker">PRODUCT DETAILS</div>
                <h2>Specifications</h2>
                <div className="future-spec-card">
                  <ProductImage
                    imageUrl={selectedProduct.image_url}
                    crop={selectedProduct.image_crop}
                    alt={selectedProduct.name}
                  />
                  <div>
                    <span className="future-kicker">
                      {selectedProduct.category?.name || 'Merchandise'}
                    </span>
                    <h3>{selectedProduct.name}</h3>
                    <strong>{formatIDR(selectedProduct.price)}</strong>
                  </div>
                </div>
                <div className="future-spec-list">
                  <div>
                    <span>Availability</span>
                    <b>{selectedProduct.status}</b>
                  </div>
                  <div>
                    <span>Color / Tone</span>
                    <b>{selectedProduct.tone || 'Standard'}</b>
                  </div>
                  <div>
                    <span>Stock remaining</span>
                    <b>{selectedProduct.stock_quantity}</b>
                  </div>
                </div>
                <Link
                  to={`/product/${selectedProduct.id}`}
                  className="future-secondary btn-link-center"
                >
                  View Product Page
                </Link>
              </section>
            )}

            <section className="future-section">
              <div className="future-kicker">WE ARE HERE TO HELP</div>
              <h2>Help Center &amp; FAQ</h2>
              <div className="future-faq">
                {faqs.map((item, index) => (
                  <div className="future-faq-item" key={item.q}>
                    <button
                      type="button"
                      onClick={() => setActiveFAQ(activeFAQ === index ? null : index)}
                    >
                      <span>{item.q}</span>
                      <Icon name={activeFAQ === index ? 'close' : 'plus'} size={18} />
                    </button>
                    {activeFAQ === index && <p>{item.a}</p>}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
