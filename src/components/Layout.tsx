import { useEffect } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { Logo } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { useStore } from '@/contexts/StoreContext'
import { usePwaInstall } from '@/lib/usePwaInstall'

export function TopBar({
  title,
  onBack,
  backTo,
  showCart = true,
  rightSlot,
}: {
  title?: string
  onBack?: () => void
  backTo?: string
  showCart?: boolean
  rightSlot?: React.ReactNode
}) {
  const navigate = useNavigate()
  const { itemCount } = useCart()

  const handleBack = () => {
    if (onBack) onBack()
    else if (backTo) navigate(backTo)
    else navigate(-1)
  }

  return (
    <header className="topbar">
      {onBack || backTo ? (
        <button type="button" className="icon-button" onClick={handleBack} aria-label="Go back">
          <Icon name="back" />
        </button>
      ) : (
        <Link to="/" aria-label="PresUniv Store Home">
          <Logo />
        </Link>
      )}
      {title && <h1>{title}</h1>}
      {rightSlot ? (
        <div className="topbar-right">{rightSlot}</div>
      ) : showCart ? (
        <button
          type="button"
          className="icon-button topbar-cart-btn"
          onClick={() => navigate('/cart')}
          aria-label="Shopping cart"
        >
          <Icon name="cart" />
          {itemCount > 0 && <span className="badge">{itemCount}</span>}
        </button>
      ) : (
        <span />
      )}
    </header>
  )
}

function DesktopHeader() {
  const { user, isAdmin } = useAuth()
  const { itemCount } = useCart()
  const { unreadNotifications } = useStore()
  const { canInstall, install } = usePwaInstall()

  const navLinks = [
    { to: '/', label: 'Home', end: true },
    { to: '/shop', label: 'Shop' },
    { to: '/vouchers', label: 'Vouchers' },
    { to: '/custom', label: 'Custom Merch' },
    { to: '/orders', label: 'My Orders' },
    { to: '/about', label: 'About' },
  ]

  return (
    <header className="desktop-header">
      <div className="desktop-header-inner">
        <Link to="/" className="desktop-brand" aria-label="PresUniv Store Home">
          <Logo />
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon name="shield" size={15} />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="desktop-actions">
          {canInstall && (
            <button type="button" className="install-pill-btn" onClick={() => void install()}>
              <Icon name="download" size={15} />
              <span>Install App</span>
            </button>
          )}
          <Link to="/wishlist" className="icon-button" aria-label="Wishlist" title="Wishlist">
            <Icon name="heart" size={20} />
          </Link>
          <Link
            to="/notifications"
            className="icon-button"
            aria-label="Notifications"
            title="Notifications"
          >
            <Icon name="bell" size={20} />
            {unreadNotifications > 0 && (
              <span className="badge">{unreadNotifications > 9 ? '9+' : unreadNotifications}</span>
            )}
          </Link>
          <Link to="/cart" className="icon-button" aria-label="Shopping cart" title="Shopping cart">
            <Icon name="cart" size={20} />
            {itemCount > 0 && <span className="badge">{itemCount > 99 ? '99+' : itemCount}</span>}
          </Link>
          <Link to={user ? '/profile' : '/login'} className="header-account-btn">
            <Icon name="user" size={17} />
            <span>{user ? 'Account' : 'Sign in'}</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

function DesktopFooter() {
  const { storeSettings } = useStore()
  const { canInstall, install } = usePwaInstall()

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-brand-col">
          <Logo light />
          <p>
            Official merchandise, academic essentials, and custom apparel made for the President
            University community.
          </p>
          {canInstall && (
            <button type="button" className="footer-install-btn" onClick={() => void install()}>
              <Icon name="download" size={16} />
              Install PresUniv Store App
            </button>
          )}
        </div>

        <div className="footer-col">
          <h4>Shop</h4>
          <Link to="/shop">All Products</Link>
          <Link to="/vouchers">Student Vouchers</Link>
          <Link to="/custom">Custom Merchandise</Link>
          <Link to="/wishlist">Wishlist</Link>
        </div>

        <div className="footer-col">
          <h4>Customer</h4>
          <Link to="/orders">My Orders</Link>
          <Link to="/profile">Account Profile</Link>
          <Link to="/help">Community & FAQ</Link>
          <Link to="/about">About & Store Location</Link>
        </div>

        <div className="footer-col">
          <h4>Campus Store</h4>
          <p>{storeSettings.pickup_location}</p>
          <p>{storeSettings.store_hours}</p>
          {storeSettings.instagram_handle && <p>Instagram: {storeSettings.instagram_handle}</p>}
          {storeSettings.contact_email && <p>{storeSettings.contact_email}</p>}
        </div>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} PresUniv Store. All rights reserved.</span>
        <span>Secure payments via verified bank transfer</span>
      </div>
    </footer>
  )
}

function BottomNav() {
  const nav = [
    { to: '/', id: 'home', label: 'Home', end: true },
    { to: '/shop', id: 'shop', label: 'Shop' },
    { to: '/custom', id: 'custom', label: 'Custom' },
    { to: '/orders', id: 'orders', label: 'Orders' },
    { to: '/profile', id: 'profile', label: 'Profile' },
  ]
  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      {nav.map((item) => (
        <NavLink
          key={item.id}
          to={item.to}
          end={item.end}
          className={({ isActive }) => (isActive ? 'active' : '')}
        >
          <span className="nav-icon">
            <Icon name={item.id} size={21} />
          </span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

const BOTTOM_NAV_PATHS = ['/', '/shop', '/custom', '/orders', '/profile']
const HIDE_CHROME_PREFIXES = ['/login', '/register', '/forgot-password', '/reset-password']

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const { isOnline, toasts, dismissToast } = useStore()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  const isAuthPage = HIDE_CHROME_PREFIXES.some((p) => location.pathname.startsWith(p))
  const isAdminPage = location.pathname.startsWith('/admin')
  const showBottomNav = BOTTOM_NAV_PATHS.includes(location.pathname)

  return (
    <div className={`app-shell ${isAdminPage ? 'admin-mode' : ''}`}>
      {!isOnline && (
        <div className="offline-banner" role="status">
          <Icon name="wifiOff" size={16} />
          <span>You are offline. Reconnect to place orders or sync account data.</span>
        </div>
      )}

      {!isAuthPage && <DesktopHeader />}

      <div className={`app-main ${showBottomNav ? 'has-bottom-nav' : ''}`}>{children}</div>

      {!isAuthPage && !isAdminPage && <DesktopFooter />}
      {showBottomNav && <BottomNav />}

      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast-item toast-${toast.tone}`}>
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
