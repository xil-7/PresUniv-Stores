import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon, ServiceIcon } from '@/components/Icons'
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Logo,
  ProductCard,
  ProductImage,
  SectionHead,
  SupabaseConfigNotice,
} from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useStore } from '@/contexts/StoreContext'
import { formatDate, formatIDR } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'

export function HomePage() {
  usePageMeta(
    'Home',
    'Shop official President University apparel, drinkware, accessories, academic essentials, and custom campus merchandise.',
  )
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { itemCount } = useCart()
  const {
    categories,
    products,
    unreadNotifications,
    loadingCatalog,
    catalogError,
    isConfigured,
    refreshCatalog,
  } = useStore()
  const [searchText, setSearchText] = useState('')

  const shortcuts = [
    { label: 'Shop', to: '/shop' },
    { label: 'New Arrivals', to: '/shop?sort=newest' },
    { label: 'Best Sellers', to: '/shop?sort=popular' },
    { label: 'Pre-Order', to: '/shop?status=PRE-ORDER' },
    { label: 'Custom Merch', to: '/custom' },
    { label: 'My Orders', to: '/orders' },
    { label: 'Vouchers', to: '/vouchers' },
    { label: 'Academic', to: '/shop?category=academic-supplies' },
  ]

  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 8)
  const displayProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 8)
  const preorderFeature =
    products.find((p) => p.status === 'PRE-ORDER' && p.is_featured) ||
    products.find((p) => p.status === 'PRE-ORDER') ||
    null

  const greetingName = profile?.full_name ? profile.full_name.split(' ')[0] : 'PresUnivers'

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchText.trim()
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop')
  }

  return (
    <div className="screen with-nav home-screen">
      {/* Mobile navy header (desktop uses DesktopHeader) */}
      <div className="home-header">
        <div className="home-brand-row">
          <Logo light />
          <div className="header-actions">
            <button
              type="button"
              className="icon-button glass"
              onClick={() => navigate('/notifications')}
              aria-label="Notifications"
            >
              <Icon name="bell" size={20} />
              {unreadNotifications > 0 && (
                <span className="badge notification-badge">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
            <button
              type="button"
              className="icon-button glass"
              onClick={() => navigate('/cart')}
              aria-label="Shopping cart"
            >
              <Icon name="cart" size={20} />
              {itemCount > 0 && <span className="badge">{itemCount}</span>}
            </button>
          </div>
        </div>
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Hi, {greetingName}!</h1>
        <form className="searchbar" onSubmit={handleSearch}>
          <Icon name="search" size={19} />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search official merchandise"
            aria-label="Search official merchandise"
          />
        </form>
      </div>

      <main className="content home-content page-container">
        {!isConfigured && <SupabaseConfigNotice />}
        {catalogError && <ErrorBanner message={catalogError} onRetry={() => void refreshCatalog()} />}

        <section className="hero-voucher-row">
          <section className="hero">
            <img src="/assets/presuniv-hero.png" alt="PresUniv Store merchandise collection" />
            <div className="hero-shade" />
            <div className="hero-copy">
              <span>OFFICIAL CAMPUS COLLECTION</span>
              <h2>
                Wear your
                <br />
                university pride.
              </h2>
              <p className="hero-subtext">
                Curated apparel, drinkware, accessories, and academic essentials for PresUnivers.
              </p>
              <div className="hero-cta-row">
                <Link to="/shop" className="hero-btn">
                  Explore collection <Icon name="arrow" size={16} />
                </Link>
                <Link to="/custom" className="hero-btn-ghost">
                  Custom merch
                </Link>
              </div>
            </div>
          </section>

          <Link to="/vouchers" className="voucher-teaser">
            <div className="voucher-icon">
              <Icon name="ticket" />
            </div>
            <div>
              <small>STUDENT PERKS</small>
              <h3>Claim exclusive store vouchers</h3>
              <p>Discounts &amp; free campus delivery offers</p>
            </div>
            <Icon name="arrow" size={18} />
          </Link>
        </section>

        <section className="home-section">
          <SectionHead title="Explore services" />
          <div className="shortcut-grid">
            {shortcuts.map((item, index) => (
              <Link key={item.label} to={item.to} className="shortcut-item">
                <span>
                  <ServiceIcon index={index} />
                </span>
                <small>{item.label}</small>
              </Link>
            ))}
          </div>
        </section>

        {categories.length > 0 && (
          <section className="home-section">
            <SectionHead title="Shop by category" action="See all" to="/shop" />
            <div className="category-row category-row-5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${encodeURIComponent(cat.slug)}`}
                  className="category-tile"
                >
                  <ProductImage
                    imageUrl={cat.image_url}
                    crop={cat.image_crop}
                    alt={cat.name}
                  />
                  <span>{cat.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="home-section">
          <SectionHead title="Featured & New Arrivals" action="View all" to="/shop" />
          {loadingCatalog ? (
            <LoadingState message="Loading merchandise catalog..." />
          ) : displayProducts.length > 0 ? (
            <div className="home-product-grid">
              {displayProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon="shop"
              title="No products available yet"
              description={
                isConfigured
                  ? 'Products added by the administrator will appear here.'
                  : 'Connect Supabase and run supabase/seed.sql to populate the catalog.'
              }
              actionLabel="Browse Shop"
              actionTo="/shop"
            />
          )}
        </section>

        {preorderFeature && (
          <section
            className="preorder-feature"
            onClick={() => navigate(`/product/${preorderFeature.id}`)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                navigate(`/product/${preorderFeature.id}`)
              }
            }}
          >
            <ProductImage
              imageUrl={preorderFeature.image_url}
              crop={preorderFeature.image_crop}
              alt={preorderFeature.name}
            />
            <div className="preorder-feature-copy">
              <span>LIMITED PRE-ORDER</span>
              <h2>{preorderFeature.name}</h2>
              <p>
                {preorderFeature.preorder_deadline
                  ? `Orders close ${formatDate(preorderFeature.preorder_deadline)}`
                  : 'Limited seasonal campus batch'}
              </p>
              <div className="preorder-feature-footer">
                <strong>{formatIDR(preorderFeature.price)}</strong>
                <span className="preorder-cta">
                  View item <Icon name="arrow" size={14} />
                </span>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
