import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ProductCard,
  SupabaseConfigNotice,
} from '@/components/ProductUI'
import { useStore } from '@/contexts/StoreContext'
import { usePageMeta } from '@/lib/usePageMeta'

export function ShopPage() {
  usePageMeta('Shop', 'Browse official President University merchandise, apparel, drinkware, accessories, and academic supplies.')
  const [searchParams, setSearchParams] = useSearchParams()
  const { categories, products, loadingCatalog, catalogError, isConfigured, refreshCatalog } =
    useStore()

  const initialCategory = searchParams.get('category') || 'all'
  const initialStatus = searchParams.get('status') || 'All'
  const initialQuery = searchParams.get('q') || ''
  const initialSort = searchParams.get('sort') || 'popular'

  const [categorySlug, setCategorySlug] = useState(initialCategory)
  const [status, setStatus] = useState(initialStatus)
  const [query, setQuery] = useState(initialQuery)
  const [sort, setSort] = useState(initialSort)
  const [colorFilter, setColorFilter] = useState('All')
  const [sizeFilter, setSizeFilter] = useState('All')

  const availableColors = useMemo(() => {
    const set = new Set<string>()
    for (const p of products) {
      for (const v of p.variants ?? []) {
        if (v.is_active && v.color) set.add(v.color)
      }
    }
    return Array.from(set).sort()
  }, [products])

  const availableSizes = useMemo(() => {
    const order = ['S', 'M', 'L', 'XL', 'One size', 'One size / adjustable', 'Set']
    const set = new Set<string>()
    for (const p of products) {
      for (const v of p.variants ?? []) {
        if (v.is_active && v.size) set.add(v.size)
      }
    }
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a)
      const ib = order.indexOf(b)
      if (ia === -1 && ib === -1) return a.localeCompare(b)
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
  }, [products])

  useEffect(() => {
    setCategorySlug(searchParams.get('category') || 'all')
    setStatus(searchParams.get('status') || 'All')
    setQuery(searchParams.get('q') || '')
    setSort(searchParams.get('sort') || 'popular')
  }, [searchParams])

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (!value || value === 'all' || value === 'All' || (key === 'sort' && value === 'popular')) {
      next.delete(key)
    } else {
      next.set(key, value)
    }
    setSearchParams(next, { replace: true })
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products
      .filter((p) => {
        if (categorySlug === 'all') return true
        return p.category?.slug === categorySlug || p.category?.name.toLowerCase() === categorySlug.toLowerCase()
      })
      .filter((p) => status === 'All' || p.status === status)
      .filter((p) => {
        if (colorFilter === 'All') return true
        return (p.variants ?? []).some((v) => v.is_active && v.color === colorFilter)
      })
      .filter((p) => {
        if (sizeFilter === 'All') return true
        return (p.variants ?? []).some((v) => v.is_active && v.size === sizeFilter)
      })
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.tone.toLowerCase().includes(q) ||
          (p.category?.name || '').toLowerCase().includes(q),
      )
      .sort((a, b) => {
        if (sort === 'price_asc') return (a.price || Number.MAX_SAFE_INTEGER) - (b.price || Number.MAX_SAFE_INTEGER)
        if (sort === 'price_desc') return b.price - a.price
        if (sort === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        return b.popularity_score - a.popularity_score
      })
  }, [products, categorySlug, status, colorFilter, sizeFilter, query, sort])

  return (
    <div className="screen with-nav">
      <div className="mobile-only-topbar">
        <TopBar title="Shop" />
      </div>

      <main className="content shop-content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">OFFICIAL CATALOG</span>
            <h1>Shop Merchandise</h1>
          </div>
          <p>
            <strong>{shown.length}</strong> product{shown.length === 1 ? '' : 's'} available
          </p>
        </div>

        {!isConfigured && <SupabaseConfigNotice />}
        {catalogError && <ErrorBanner message={catalogError} onRetry={() => void refreshCatalog()} />}

        <div className="shop-toolbar">
          <label className="searchbar light shop-search">
            <Icon name="search" size={19} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                updateFilter('q', e.target.value)
              }}
              placeholder="Search merchandise, color, or category"
            />
            {query && (
              <button
                type="button"
                className="clear-input-btn"
                onClick={() => {
                  setQuery('')
                  updateFilter('q', '')
                }}
                aria-label="Clear search"
              >
                <Icon name="close" size={15} />
              </button>
            )}
          </label>

          <div className="chip-scroll">
            <button
              type="button"
              className={categorySlug === 'all' ? 'selected' : ''}
              onClick={() => {
                setCategorySlug('all')
                updateFilter('category', 'all')
              }}
            >
              All
            </button>
            {categories.map((c) => (
              <button
                type="button"
                key={c.id}
                className={categorySlug === c.slug ? 'selected' : ''}
                onClick={() => {
                  setCategorySlug(c.slug)
                  updateFilter('category', c.slug)
                }}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="filter-row">
            <div>
              {['All', 'READY STOCK', 'PRE-ORDER'].map((s) => (
                <button
                  type="button"
                  key={s}
                  className={status === s ? 'active' : ''}
                  onClick={() => {
                    setStatus(s)
                    updateFilter('status', s)
                  }}
                >
                  {s === 'All' ? 'All stock' : s === 'READY STOCK' ? 'Ready stock' : 'Pre-order'}
                </button>
              ))}
            </div>
            <label>
              <Icon name="tune" size={16} />
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value)
                  updateFilter('sort', e.target.value)
                }}
                aria-label="Sort products"
              >
                <option value="popular">Popular</option>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </label>
          </div>

          <div className="secondary-filter-row">
            <label className="mini-select">
              <span>Color</span>
              <select
                value={colorFilter}
                onChange={(e) => setColorFilter(e.target.value)}
                aria-label="Filter by color"
              >
                <option value="All">All colors</option>
                {availableColors.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="mini-select">
              <span>Size</span>
              <select
                value={sizeFilter}
                onChange={(e) => setSizeFilter(e.target.value)}
                aria-label="Filter by size"
              >
                <option value="All">All sizes</option>
                {availableSizes.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            {(colorFilter !== 'All' || sizeFilter !== 'All' || status !== 'All' || categorySlug !== 'all' || query) && (
              <button
                type="button"
                className="clear-filters-btn"
                onClick={() => {
                  setQuery('')
                  setCategorySlug('all')
                  setStatus('All')
                  setColorFilter('All')
                  setSizeFilter('All')
                  setSearchParams({})
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        <div className="catalog-head mobile-only-count">
          <p>
            <strong>{shown.length}</strong> product{shown.length === 1 ? '' : 's'} found
          </p>
        </div>

        {loadingCatalog ? (
          <LoadingState message="Loading products..." />
        ) : shown.length > 0 ? (
          <div className="product-grid">
            {shown.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon="search"
            title="No products found"
            description={
              isConfigured
                ? 'Try adjusting your search query, category, or stock filter.'
                : 'Connect Supabase and run supabase/seed.sql to load store products.'
            }
            actionLabel={query || categorySlug !== 'all' || status !== 'All' ? 'Reset filters' : undefined}
            onAction={() => {
              setQuery('')
              setCategorySlug('all')
              setStatus('All')
              setSearchParams({})
            }}
          />
        )}
      </main>
    </div>
  )
}
