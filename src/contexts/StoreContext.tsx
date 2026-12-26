import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { CATALOGUE_CATEGORIES, CATALOGUE_PRODUCTS } from '@/data/catalogue'
import {
  addFavorite,
  fetchCategories,
  fetchFavoriteIds,
  fetchNotifications,
  fetchProducts,
  fetchStoreSettings,
  removeFavorite,
} from '@/lib/api'
import { isSupabaseConfigured } from '@/lib/supabase'
import { getFriendlyError } from '@/lib/format'
import type { Category, Product, StoreSettings } from '@/types/database'
import { useAuth } from './AuthContext'

export interface ToastMessage {
  id: number
  text: string
  tone: 'info' | 'success' | 'error'
}

interface StoreContextValue {
  categories: Category[]
  products: Product[]
  storeSettings: StoreSettings
  favoriteIds: string[]
  unreadNotifications: number
  loadingCatalog: boolean
  catalogError: string | null
  isOnline: boolean
  isConfigured: boolean
  usingFallbackCatalog: boolean
  refreshCatalog: () => Promise<void>
  refreshSettings: () => Promise<void>
  refreshFavorites: () => Promise<void>
  refreshUnreadCount: () => Promise<void>
  toggleFavorite: (productId: string) => Promise<boolean>
  toasts: ToastMessage[]
  showToast: (text: string, tone?: ToastMessage['tone']) => void
  dismissToast: (id: number) => void
}

const DEFAULT_SETTINGS: StoreSettings = {
  id: 1,
  store_name: 'PresUniv Store',
  bank_name: '',
  bank_account_name: '',
  bank_account_number: '',
  bank_branch: '',
  payment_instructions:
    'Transfer the exact order total, include your order reference in the transfer note, and upload your receipt on the Order Details page for manual verification.',
  pickup_location: 'President University Building A, Jababeka, Cikarang',
  store_hours: 'Please confirm operating hours with the university store team.',
  contact_email: '',
  contact_phone: '',
  instagram_handle: '@presunivstore',
  delivery_fee_flat: 15000,
  updated_at: new Date().toISOString(),
}

const StoreContext = createContext<StoreContextValue | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_SETTINGS)
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [usingFallbackCatalog, setUsingFallbackCatalog] = useState(false)
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3600)
  }, [])

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      showToast('Back online.', 'success')
    }
    const onOffline = () => {
      setIsOnline(false)
      showToast('You are offline. Some live features are paused.', 'error')
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [showToast])

  const refreshCatalog = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setCategories(CATALOGUE_CATEGORIES)
      setProducts(CATALOGUE_PRODUCTS)
      setUsingFallbackCatalog(true)
      setLoadingCatalog(false)
      setCatalogError(null)
      return
    }
    setLoadingCatalog(true)
    setCatalogError(null)
    try {
      const [cats, prods, settings] = await Promise.all([
        fetchCategories(false),
        fetchProducts(false),
        fetchStoreSettings(),
      ])
      if (prods.length > 0) {
        setCategories(cats.length > 0 ? cats : CATALOGUE_CATEGORIES)
        setProducts(prods)
        setUsingFallbackCatalog(false)
      } else {
        setCategories(CATALOGUE_CATEGORIES)
        setProducts(CATALOGUE_PRODUCTS)
        setUsingFallbackCatalog(true)
      }
      setStoreSettings(settings)
    } catch (err) {
      setCategories(CATALOGUE_CATEGORIES)
      setProducts(CATALOGUE_PRODUCTS)
      setUsingFallbackCatalog(true)
      setCatalogError(getFriendlyError(err))
    } finally {
      setLoadingCatalog(false)
    }
  }, [])

  const refreshSettings = useCallback(async () => {
    if (!isSupabaseConfigured) return
    try {
      const settings = await fetchStoreSettings()
      setStoreSettings(settings)
    } catch {
      // Keep current settings
    }
  }, [])

  const refreshFavorites = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setFavoriteIds([])
      return
    }
    try {
      const ids = await fetchFavoriteIds(user.id)
      setFavoriteIds(ids)
    } catch {
      setFavoriteIds([])
    }
  }, [user])

  const refreshUnreadCount = useCallback(async () => {
    if (!isSupabaseConfigured || !user) {
      setUnreadNotifications(0)
      return
    }
    try {
      const list = await fetchNotifications(user.id)
      setUnreadNotifications(list.filter((n) => !n.is_read).length)
    } catch {
      setUnreadNotifications(0)
    }
  }, [user])

  useEffect(() => {
    void refreshCatalog()
  }, [refreshCatalog])

  useEffect(() => {
    void refreshFavorites()
    void refreshUnreadCount()
  }, [refreshFavorites, refreshUnreadCount])

  const toggleFavorite = useCallback(
    async (productId: string) => {
      if (!isSupabaseConfigured) {
        showToast('Connect Supabase to save favorites.', 'info')
        return false
      }
      if (!user) {
        showToast('Please log in to save favorites.', 'info')
        return false
      }
      const isFav = favoriteIds.includes(productId)
      try {
        if (isFav) {
          await removeFavorite(user.id, productId)
          setFavoriteIds((prev) => prev.filter((id) => id !== productId))
          showToast('Removed from wishlist.', 'info')
        } else {
          await addFavorite(user.id, productId)
          setFavoriteIds((prev) => [...prev, productId])
          showToast('Saved to wishlist.', 'success')
        }
        return !isFav
      } catch (err) {
        showToast(getFriendlyError(err), 'error')
        return isFav
      }
    },
    [favoriteIds, showToast, user],
  )

  const value = useMemo<StoreContextValue>(
    () => ({
      categories,
      products,
      storeSettings,
      favoriteIds,
      unreadNotifications,
      loadingCatalog,
      catalogError,
      isOnline,
      isConfigured: isSupabaseConfigured,
      usingFallbackCatalog,
      refreshCatalog,
      refreshSettings,
      refreshFavorites,
      refreshUnreadCount,
      toggleFavorite,
      toasts,
      showToast,
      dismissToast,
    }),
    [
      categories,
      products,
      storeSettings,
      favoriteIds,
      unreadNotifications,
      loadingCatalog,
      catalogError,
      isOnline,
      usingFallbackCatalog,
      refreshCatalog,
      refreshSettings,
      refreshFavorites,
      refreshUnreadCount,
      toggleFavorite,
      toasts,
      showToast,
      dismissToast,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
