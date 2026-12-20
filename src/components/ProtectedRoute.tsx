import { Link, Navigate, useLocation } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { LoadingState } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isConfigured } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="screen page-container">
        <LoadingState message="Checking your session..." />
      </div>
    )
  }

  if (!isConfigured) {
    return (
      <div className="screen page-container">
        <div className="unauthorized-card">
          <div className="unauth-icon">
            <Icon name="info" size={32} />
          </div>
          <h1>Backend Setup Required</h1>
          <p>
            Configure your Supabase project credentials in <code>.env</code> to enable accounts,
            checkout, orders, and protected pages.
          </p>
          <div className="unauth-actions">
            <Link to="/" className="primary-wide btn-link-center">
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  }

  return <>{children}</>
}

export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, profile, loading, isAdmin, isConfigured } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="screen page-container">
        <LoadingState message="Verifying administrator access..." />
      </div>
    )
  }

  if (!isConfigured) {
    return (
      <div className="screen page-container">
        <div className="unauthorized-card">
          <div className="unauth-icon">
            <Icon name="shield" size={32} />
          </div>
          <h1>Supabase Not Configured</h1>
          <p>
            Connect Supabase and assign an administrator account in the database to access the
            Admin Dashboard.
          </p>
          <Link to="/" className="primary-wide btn-link-center">
            Return to Store
          </Link>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  if (!isAdmin) {
    return (
      <div className="screen page-container">
        <div className="unauthorized-card">
          <div className="unauth-icon danger">
            <Icon name="shield" size={32} />
          </div>
          <h1>Access Restricted</h1>
          <p>
            This area is restricted to authorized PresUniv Store administrators. Signed in as{' '}
            <strong>{profile?.email || user.email}</strong> (role: {profile?.role || 'customer'}).
          </p>
          <div className="unauth-actions">
            <Link to="/" className="primary-wide btn-link-center">
              Return to Store
            </Link>
            <Link to="/profile" className="secondary-wide btn-link-center">
              Go to Profile
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
