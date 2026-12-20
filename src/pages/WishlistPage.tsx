import { TopBar } from '@/components/Layout'
import { EmptyState, ProductCard } from '@/components/ProductUI'
import { useStore } from '@/contexts/StoreContext'
import { usePageMeta } from '@/lib/usePageMeta'

export function WishlistPage() {
  usePageMeta('Wishlist', 'Your saved PresUniv Store merchandise favorites.')
  const { products, favoriteIds } = useStore()
  const saved = products.filter((p) => favoriteIds.includes(p.id))

  return (
    <div className="screen">
      <div className="mobile-only-topbar">
        <TopBar title="Wishlist" backTo="/profile" />
      </div>
      <main className="content page-container">
        <div className="page-heading-desktop">
          <div>
            <span className="page-kicker">SAVED ITEMS</span>
            <h1>My Wishlist</h1>
          </div>
          <p>{saved.length} saved item{saved.length === 1 ? '' : 's'}</p>
        </div>

        {saved.length > 0 ? (
          <div className="product-grid">
            {saved.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon="heart"
            title="Your wishlist is empty"
            description="Tap the heart icon on any merchandise item to save it here."
            actionLabel="Explore Shop"
            actionTo="/shop"
            full
          />
        )}
      </main>
    </div>
  )
}
