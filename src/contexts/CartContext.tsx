import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import { getFriendlyError, makeCartKey } from '@/lib/format'
import type { CartEntry, Product, ProductVariant } from '@/types/database'
import { useAuth } from './AuthContext'
import { useStore } from './StoreContext'

const GUEST_CART_KEY = 'presuniv_store_guest_cart_v1'

interface StoredGuestItem {
  product_id: string
  variant_id: string | null
  selected_size: string
  selected_color: string
  quantity: number
}

interface CartContextValue {
  items: CartEntry[]
  itemCount: number
  subtotal: number
  loading: boolean
  addItem: (params: {
    product: Product
    variant?: ProductVariant | null
    size: string
    color: string
    quantity: number
  }) => Promise<void>
  updateQuantity: (key: string, quantity: number) => Promise<void>
  removeItem: (key: string) => Promise<void>
  clearCart: () => Promise<void>
  refreshCart: () => Promise<void>
}

const CartContext = createContext<CartContextValue | null>(null)

function readGuestCart(): StoredGuestItem[] {
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeGuestCart(items: StoredGuestItem[]) {
  try {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

const isUuid = (value: string | null | undefined) =>
  Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const { products, showToast } = useStore()
  const [items, setItems] = useState<CartEntry[]>([])
  const [loading, setLoading] = useState(false)

  const refreshCart = useCallback(async () => {
    if (user && isSupabaseConfigured && supabase) {
      setLoading(true)
      try {
        // Merge only real UUID guest cart entries into the authenticated user's DB cart
        const guest = readGuestCart()
        const localOnly: StoredGuestItem[] = []
        if (guest.length > 0) {
          for (const g of guest) {
            if (!isUuid(g.product_id)) {
              localOnly.push(g)
              continue
            }
            const { data: existing } = await supabase
              .from('cart_items')
              .select('id, quantity')
              .eq('user_id', user.id)
              .eq('product_id', g.product_id)
              .eq('selected_size', g.selected_size)
              .eq('selected_color', g.selected_color)
              .maybeSingle()

            if (existing) {
              await supabase
                .from('cart_items')
                .update({ quantity: Math.min(99, (existing.quantity as number) + g.quantity) })
                .eq('id', existing.id)
            } else {
              await supabase.from('cart_items').insert({
                user_id: user.id,
                product_id: g.product_id,
                variant_id: isUuid(g.variant_id) ? g.variant_id : null,
                selected_size: g.selected_size,
                selected_color: g.selected_color,
                quantity: Math.min(99, g.quantity),
              })
            }
          }
          writeGuestCart(localOnly)
        }

        const { data, error } = await supabase
          .from('cart_items')
          .select('*, product:products(*, category:categories(*), variants:product_variants(*))')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })

        if (error) throw error
        const mapped: CartEntry[] = (data ?? [])
          .filter((row) => row.product)
          .map((row) => {
            const size = (row.selected_size as string) || 'One size'
            const color = (row.selected_color as string) || 'Default'
            return {
              id: row.id as string,
              key: makeCartKey(row.product_id as string, size, color),
              product_id: row.product_id as string,
              variant_id: (row.variant_id as string | null) ?? null,
              selected_size: size,
              selected_color: color,
              quantity: row.quantity as number,
              product: row.product as Product,
            }
          })
        // Include any local fallback-catalogue items stored in localStorage
        const fallbackEntries: CartEntry[] = []
        for (const g of localOnly) {
          const product = products.find((p) => p.id === g.product_id)
          if (!product) continue
          fallbackEntries.push({
            key: makeCartKey(g.product_id, g.selected_size, g.selected_color),
            product_id: g.product_id,
            variant_id: g.variant_id,
            selected_size: g.selected_size,
            selected_color: g.selected_color,
            quantity: g.quantity,
            product,
          })
        }
        setItems([...mapped, ...fallbackEntries])
      } catch (err) {
        showToast(getFriendlyError(err), 'error')
      } finally {
        setLoading(false)
      }
      return
    }

    // Guest or local-catalogue cart resolved against current catalog products
    const guest = readGuestCart()
    const resolved: CartEntry[] = []
    for (const g of guest) {
      const product = products.find((p) => p.id === g.product_id)
      if (!product) continue
      resolved.push({
        key: makeCartKey(g.product_id, g.selected_size, g.selected_color),
        product_id: g.product_id,
        variant_id: g.variant_id,
        selected_size: g.selected_size,
        selected_color: g.selected_color,
        quantity: g.quantity,
        product,
      })
    }
    setItems(resolved)
  }, [products, showToast, user])

  useEffect(() => {
    void refreshCart()
  }, [refreshCart])

  const addItem = useCallback(
    async ({
      product,
      variant,
      size,
      color,
      quantity,
    }: {
      product: Product
      variant?: ProductVariant | null
      size: string
      color: string
      quantity: number
    }) => {
      const maxStock = variant ? variant.stock_quantity : product.stock_quantity
      if (maxStock <= 0) {
        showToast('This item is currently out of stock.', 'error')
        return
      }
      const cleanSize = size || 'One size'
      const cleanColor = color || product.tone || 'Default'
      const key = makeCartKey(product.id, cleanSize, cleanColor)

      if (user && isSupabaseConfigured && supabase && isUuid(product.id)) {
        const existing = items.find((i) => i.key === key)
        const nextQty = Math.min(maxStock, (existing?.quantity || 0) + quantity)
        if (existing?.id) {
          const { error } = await supabase
            .from('cart_items')
            .update({ quantity: nextQty })
            .eq('id', existing.id)
          if (error) throw error
        } else {
          const { error } = await supabase.from('cart_items').insert({
            user_id: user.id,
            product_id: product.id,
            variant_id: variant?.id ?? null,
            selected_size: cleanSize,
            selected_color: cleanColor,
            quantity: Math.min(maxStock, quantity),
          })
          if (error) throw error
        }
        await refreshCart()
        showToast(`Added ${product.name} to cart.`, 'success')
        return
      }

      const guest = readGuestCart()
      const idx = guest.findIndex(
        (g) =>
          g.product_id === product.id &&
          g.selected_size === cleanSize &&
          g.selected_color === cleanColor,
      )
      if (idx >= 0) {
        guest[idx].quantity = Math.min(maxStock, guest[idx].quantity + quantity)
      } else {
        guest.push({
          product_id: product.id,
          variant_id: variant?.id ?? null,
          selected_size: cleanSize,
          selected_color: cleanColor,
          quantity: Math.min(maxStock, quantity),
        })
      }
      writeGuestCart(guest)
      await refreshCart()
      showToast(`Added ${product.name} to cart.`, 'success')
    },
    [items, refreshCart, showToast, user],
  )

  const updateQuantity = useCallback(
    async (key: string, quantity: number) => {
      const target = items.find((i) => i.key === key)
      if (!target) return
      const variant = target.product.variants?.find((v) => v.id === target.variant_id)
      const maxStock = variant ? variant.stock_quantity : target.product.stock_quantity
      const nextQty = Math.max(1, Math.min(maxStock || 1, quantity))

      if (user && supabase && target.id) {
        const { error } = await supabase
          .from('cart_items')
          .update({ quantity: nextQty })
          .eq('id', target.id)
        if (error) {
          showToast(getFriendlyError(error), 'error')
          return
        }
        setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i)))
        return
      }

      const guest = readGuestCart().map((g) =>
        makeCartKey(g.product_id, g.selected_size, g.selected_color) === key
          ? { ...g, quantity: nextQty }
          : g,
      )
      writeGuestCart(guest)
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: nextQty } : i)))
    },
    [items, showToast, user],
  )

  const removeItem = useCallback(
    async (key: string) => {
      const target = items.find((i) => i.key === key)
      if (!target) return

      if (user && supabase && target.id) {
        const { error } = await supabase.from('cart_items').delete().eq('id', target.id)
        if (error) {
          showToast(getFriendlyError(error), 'error')
          return
        }
        setItems((prev) => prev.filter((i) => i.key !== key))
        return
      }

      const guest = readGuestCart().filter(
        (g) => makeCartKey(g.product_id, g.selected_size, g.selected_color) !== key,
      )
      writeGuestCart(guest)
      setItems((prev) => prev.filter((i) => i.key !== key))
    },
    [items, showToast, user],
  )

  const clearCart = useCallback(async () => {
    if (user && supabase) {
      await supabase.from('cart_items').delete().eq('user_id', user.id)
    }
    writeGuestCart([])
    setItems([])
  }, [user])

  const itemCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items])
  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [items],
  )

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount,
      subtotal,
      loading,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      refreshCart,
    }),
    [items, itemCount, subtotal, loading, addItem, updateQuantity, removeItem, clearCart, refreshCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
