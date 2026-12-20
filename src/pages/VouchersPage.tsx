import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { EmptyState, ErrorBanner, LoadingState, SupabaseConfigNotice } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import { claimVoucher, fetchUserVouchers, fetchVouchers } from '@/lib/api'
import { formatDate, formatIDR, formatVoucherHeadline, getFriendlyError } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { UserVoucher, Voucher } from '@/types/database'

export function VouchersPage() {
  usePageMeta('Vouchers', 'Claim exclusive President University student merchandise vouchers and campus delivery offers.')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { isConfigured, showToast } = useStore()
  const [tab, setTab] = useState<'All' | 'Available' | 'Claimed' | 'Used'>('All')
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [userVouchers, setUserVouchers] = useState<UserVoucher[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [claimingId, setClaimingId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!isConfigured) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const [allV, mine] = await Promise.all([
        fetchVouchers(false),
        user ? fetchUserVouchers(user.id) : Promise.resolve([]),
      ])
      setVouchers(allV)
      setUserVouchers(mine)
    } catch (err) {
      setError(getFriendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [isConfigured, user])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const getVoucherState = (v: Voucher): 'available' | 'claimed' | 'used' | 'expired' | 'limit' => {
    const mine = userVouchers.find((uv) => uv.voucher_id === v.id)
    if (mine?.status === 'used') return 'used'
    if (mine?.status === 'claimed') return 'claimed'
    if (v.expires_at && new Date(v.expires_at).getTime() < Date.now()) return 'expired'
    if (v.usage_limit !== null && v.used_count >= v.usage_limit) return 'limit'
    return 'available'
  }

  const handleClaim = async (v: Voucher) => {
    if (!user) {
      showToast('Please log in to claim vouchers.', 'info')
      navigate('/login', { state: { from: '/vouchers' } })
      return
    }
    setClaimingId(v.id)
    try {
      const uv = await claimVoucher(v.id)
      setUserVouchers((prev) => [...prev.filter((x) => x.voucher_id !== v.id), uv])
      showToast(`Voucher ${v.code} claimed! Apply it at checkout.`, 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setClaimingId(null)
    }
  }

  const filtered = vouchers.filter((v) => {
    const state = getVoucherState(v)
    if (tab === 'Available') return state === 'available'
    if (tab === 'Claimed') return state === 'claimed'
    if (tab === 'Used') return state === 'used'
    return true
  })

  return (
    <div className="screen">
      <div className="mobile-only-topbar">
        <TopBar title="Vouchers" backTo="/" />
      </div>

      <main className="content page-container">
        {!isConfigured && <SupabaseConfigNotice />}
        {error && <ErrorBanner message={error} onRetry={() => void loadData()} />}

        <div className="voucher-hero">
          <Icon name="ticket" size={38} />
          <div>
            <span>PRESUNIV PERKS</span>
            <h2>More value for campus life.</h2>
            <p>Claim official store vouchers and redeem them securely during checkout.</p>
          </div>
        </div>

        <div className="tabs">
          {(['All', 'Available', 'Claimed', 'Used'] as const).map((t) => (
            <button type="button" className={tab === t ? 'active' : ''} onClick={() => setTab(t)} key={t}>
              {t}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState message="Loading vouchers..." />
        ) : filtered.length > 0 ? (
          <div className="voucher-list">
            {filtered.map((v) => {
              const state = getVoucherState(v)
              return (
                <article className="voucher-card" key={v.id}>
                  <div className="voucher-cut top" />
                  <div className="voucher-cut bottom" />

                  <div className="voucher-side">
                    <Icon name="ticket" size={24} />
                    <span>{v.code}</span>
                  </div>

                  <div>
                    <span>{v.title}</span>
                    <h3>{formatVoucherHeadline(v)}</h3>
                    <p>
                      {v.description || `Min. purchase ${formatIDR(v.min_purchase)}`}
                    </p>
                    <small>
                      Code: <b>{v.code}</b>
                      {v.expires_at ? ` · Valid until ${formatDate(v.expires_at)}` : ''}
                      {v.usage_limit !== null ? ` · ${Math.max(0, v.usage_limit - v.used_count)} left` : ''}
                    </small>
                  </div>

                  <button
                    type="button"
                    className={state !== 'available' ? 'claimed' : ''}
                    disabled={state !== 'available' || claimingId === v.id}
                    onClick={() => void handleClaim(v)}
                  >
                    {claimingId === v.id
                      ? 'Claiming...'
                      : state === 'claimed'
                        ? 'Claimed'
                        : state === 'used'
                          ? 'Used'
                          : state === 'expired'
                            ? 'Expired'
                            : state === 'limit'
                              ? 'Sold Out'
                              : 'Claim Voucher'}
                  </button>
                </article>
              )
            })}
          </div>
        ) : (
          <EmptyState
            icon="ticket"
            title={`No ${tab.toLowerCase()} vouchers`}
            description={
              tab === 'Used'
                ? 'Vouchers you redeem on completed orders will appear here.'
                : 'Check back soon for new PresUniv Store promotions.'
            }
          />
        )}
      </main>
    </div>
  )
}
