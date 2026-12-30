import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { getShortColorLabel, getSwatchStyle, isVariablePriceProduct } from '@/lib/colors'
import { formatIDR } from '@/lib/format'
import { useStore } from '@/contexts/StoreContext'
import type { Product } from '@/types/database'

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="logo-lockup">
      <div className={`logo-mark ${light ? 'light' : ''}`}>
        <img
          src="/assets/presuniv-store-emblem.png"
          alt="PresUniv Store emblem"
          className="logo-emblem-img"
        />
      </div>
      <div className={light ? 'text-white' : 'text-navy'}>
        <strong>PresUniv</strong>
        <small>STORE</small>
      </div>
    </div>
  )
}

export function ProductImage({
  imageUrl,
  crop = 'jacket',
  alt = 'PresUniv Store merchandise',
  className = '',
}: {
  imageUrl?: string | null
  crop?: string
  alt?: string
  className?: string
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        className={`product-image product-photo-img ${className}`}
        loading="lazy"
      />
    )
  }
  const safeCrop = ['jacket', 'tee', 'tumbler', 'cap', 'hoodie', 'notebook'].includes(crop)
    ? crop
    : 'jacket'
  return (
    <div
      className={`product-image crop-${safeCrop} ${className}`}
      role="img"
      aria-label={alt}
    />
  )
}

export function ProductCard({ product }: { product: Product }) {
  const navigate = useNavigate()
  const { favoriteIds, toggleFavorite } = useStore()
  const isFav = favoriteIds.includes(product.id)
  const variablePrice = isVariablePriceProduct(product)

  const activeVariants = useMemo(
    () => (product.variants ?? []).filter((v) => v.is_active),
    [product.variants],
  )
  const colors = useMemo(
    () => Array.from(new Set(activeVariants.map((v) => v.color).filter(Boolean))),
    [activeVariants],
  )
  const sizes = useMemo(
    () => Array.from(new Set(activeVariants.map((v) => v.size).filter(Boolean))),
    [activeVariants],
  )
  const hasApparelSizes = sizes.length > 1

  const [selectedColor, setSelectedColor] = useState<string>(colors[0] || '')
  const activeSwatch = selectedColor ? getSwatchStyle(selectedColor) : null
  const outOfStock = !variablePrice && product.stock_quantity <= 0

  const detailHref = selectedColor
    ? `/product/${product.id}?color=${encodeURIComponent(selectedColor)}`
    : `/product/${product.id}`

  return (
    <article
      className="product-card"
      onClick={() => navigate(detailHref)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          navigate(detailHref)
        }
      }}
    >
      <div
        className="product-photo-wrap"
        style={
          activeSwatch && colors.length > 1
            ? {
                boxShadow: `inset 0 -4px 0 ${activeSwatch.ringColor}`,
                borderColor: activeSwatch.ringColor,
              }
            : undefined
        }
      >
        <ProductImage
          imageUrl={product.image_url}
          crop={product.image_crop}
          alt={product.name}
        />
        <button
          type="button"
          className={`heart ${isFav ? 'fav-active' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            void toggleFavorite(product.id)
          }}
          aria-label={isFav ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
        >
          <Icon name="heart" size={17} fill={isFav ? 'currentColor' : 'none'} />
        </button>

        {activeSwatch && selectedColor && colors.length > 1 && (
          <span
            className="card-variant-pill"
            title={`Selected variant: ${selectedColor}`}
            onClick={(e) => e.stopPropagation()}
          >
            <i
              className="swatch-dot-mini"
              style={{
                background: activeSwatch.background,
                borderColor: activeSwatch.borderColor,
              }}
            />
            {getShortColorLabel(selectedColor)}
          </span>
        )}

        <span
          className={`stock-tag ${
            variablePrice
              ? 'varies'
              : outOfStock
                ? 'out'
                : product.status === 'PRE-ORDER'
                  ? 'pre'
                  : ''
          }`}
        >
          {variablePrice
            ? 'CHECK TITLE'
            : outOfStock
              ? 'OUT OF STOCK'
              : product.status}
        </span>
      </div>

      <div className="product-card-copy">
        <h3>{product.name}</h3>

        {colors.length > 0 ? (
          <div
            className="card-swatch-row"
            onClick={(e) => e.stopPropagation()}
            role="group"
            aria-label={`Color options for ${product.name}`}
          >
            <div className="card-swatches">
              {colors.map((c) => {
                const sw = getSwatchStyle(c)
                const active = selectedColor === c
                return (
                  <button
                    key={c}
                    type="button"
                    className={`card-swatch-btn ${active ? 'active' : ''}`}
                    style={{
                      background: sw.background,
                      borderColor: active ? sw.ringColor : sw.borderColor,
                    }}
                    title={c}
                    aria-label={`Select color ${c}`}
                    aria-pressed={active}
                    onClick={() => setSelectedColor(c)}
                  />
                )
              })}
            </div>
            <span className="card-swatch-label">
              {getShortColorLabel(selectedColor || colors[0])}
            </span>
          </div>
        ) : (
          <p>{product.tone || product.category?.name || 'Official Merchandise'}</p>
        )}

        <div className="card-price-row">
          <strong>{variablePrice ? 'Price varies by title' : formatIDR(product.price)}</strong>
          {hasApparelSizes && (
            <span className="card-size-meta">{sizes.join(' · ')}</span>
          )}
        </div>
      </div>
    </article>
  )
}

export function SectionHead({
  title,
  action,
  onAction,
  to,
}: {
  title: string
  action?: string
  onAction?: () => void
  to?: string
}) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {action && to ? (
        <Link to={to} className="section-action-link">
          {action} <Icon name="arrow" size={15} />
        </Link>
      ) : action && onAction ? (
        <button type="button" onClick={onAction}>
          {action} <Icon name="arrow" size={15} />
        </button>
      ) : null}
    </div>
  )
}

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="state-box" role="status" aria-live="polite">
      <div className="spinner" />
      <p>{message}</p>
    </div>
  )
}

export function EmptyState({
  icon = 'search',
  title,
  description,
  actionLabel,
  onAction,
  actionTo,
  full = false,
}: {
  icon?: string
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  actionTo?: string
  full?: boolean
}) {
  return (
    <div className={`empty-state ${full ? 'full' : ''}`}>
      <Icon name={icon} size={36} />
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && actionTo ? (
        <Link to={actionTo} className="primary-wide btn-link-center">
          {actionLabel}
        </Link>
      ) : actionLabel && onAction ? (
        <button type="button" className="primary-wide" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="error-banner" role="alert">
      <Icon name="alert" size={18} />
      <div>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}

export function SupabaseConfigNotice() {
  return (
    <div className="config-notice" role="status">
      <Icon name="info" size={20} />
      <div>
        <b>Previewing local catalogue</b>
        <p>
          Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
          <code>.env</code> and run the SQL files in <code>supabase/</code> to sync live inventory,
          accounts, checkout, and orders.
        </p>
      </div>
    </div>
  )
}

export function StatusPill({
  label,
  tone = 'default',
}: {
  label: string
  tone?: 'default' | 'navy' | 'red' | 'green' | 'amber' | 'muted'
}) {
  return <span className={`status-pill tone-${tone}`}>{label}</span>
}
