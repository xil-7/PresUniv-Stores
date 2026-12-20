import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { usePageMeta } from '@/lib/usePageMeta'

export function NotFoundPage() {
  usePageMeta('Page Not Found')
  return (
    <div className="screen page-container">
      <div className="unauthorized-card">
        <div className="unauth-icon">
          <Icon name="search" size={32} />
        </div>
        <h1>404 — Page Not Found</h1>
        <p>The page you are looking for does not exist or has been moved.</p>
        <div className="unauth-actions">
          <Link to="/" className="primary-wide btn-link-center">
            Return to Home
          </Link>
          <Link to="/shop" className="secondary-wide btn-link-center">
            Browse Shop
          </Link>
        </div>
      </div>
    </div>
  )
}
