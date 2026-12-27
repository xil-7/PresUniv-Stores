import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { Logo, SupabaseConfigNotice } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import { getFriendlyError } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'

export function AuthPage({
  mode,
}: {
  mode: 'login' | 'register' | 'forgot' | 'reset'
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading, signIn, signUp, sendPasswordReset, updatePassword, isConfigured } = useAuth()
  const { showToast } = useStore()

  const titles = {
    login: 'Log In',
    register: 'Create Account',
    forgot: 'Forgot Password',
    reset: 'Reset Password',
  }
  usePageMeta(titles[mode])

  const [fullName, setFullName] = useState('')
  const [studentId, setStudentId] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const fromPath = (location.state as { from?: string } | null)?.from || '/profile'

  // Automatically redirect to the signed-in account page after email confirmation or existing session
  useEffect(() => {
    if (!loading && user && (mode === 'login' || mode === 'register')) {
      navigate(fromPath, { replace: true })
    }
  }, [loading, user, mode, fromPath, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessMessage('')

    if (!isConfigured) {
      setError('Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.')
      return
    }

    if ((mode === 'register' || mode === 'reset') && password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if ((mode === 'register' || mode === 'reset') && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
        showToast('Welcome back!', 'success')
        navigate(fromPath, { replace: true })
      } else if (mode === 'register') {
        const res = await signUp({ email, password, fullName, phone, studentId })
        if (res.needsEmailConfirmation) {
          setSuccessMessage(
            'Account created! Please check your email inbox and click the confirmation link to activate your account and go to your profile.',
          )
        } else {
          showToast('Account created successfully!', 'success')
          navigate('/profile', { replace: true })
        }
      } else if (mode === 'forgot') {
        await sendPasswordReset(email)
        setSuccessMessage(
          'If an account exists for that email address, we have sent a password reset link.',
        )
      } else if (mode === 'reset') {
        await updatePassword(password)
        showToast('Password updated! You are now signed in.', 'success')
        navigate('/profile', { replace: true })
      }
    } catch (err) {
      setError(getFriendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="screen auth-screen">
      <button
        type="button"
        className="auth-back"
        onClick={() => navigate(mode === 'login' ? '/' : '/login')}
        aria-label="Go back"
      >
        <Icon name="back" />
      </button>

      <div className="auth-card-wrap">
        <div className="auth-brand">
          <Link to="/" aria-label="PresUniv Store Home">
            <Logo />
          </Link>
          <span>OFFICIAL UNIVERSITY MERCHANDISE</span>
        </div>

        <main className="auth-content">
          {!isConfigured && <SupabaseConfigNotice />}

          {successMessage ? (
            <div className="auth-success">
              <div>
                <Icon name="check" size={32} />
              </div>
              <h1>Check your inbox.</h1>
              <p>{successMessage}</p>
              <Link to="/login" className="primary-wide btn-link-center">
                Back to login
              </Link>
            </div>
          ) : (
            <>
              <span>
                {mode === 'register'
                  ? 'JOIN THE COMMUNITY'
                  : mode === 'forgot'
                    ? 'ACCOUNT RECOVERY'
                    : mode === 'reset'
                      ? 'NEW PASSWORD'
                      : 'WELCOME BACK'}
              </span>
              <h1>
                {mode === 'register'
                  ? 'Create your account.'
                  : mode === 'forgot'
                    ? 'Forgot password?'
                    : mode === 'reset'
                      ? 'Set a new password.'
                      : 'Good to see you again.'}
              </h1>
              <p>
                {mode === 'forgot'
                  ? 'Enter your email address and we will send a password reset link.'
                  : mode === 'reset'
                    ? 'Choose a strong password for your PresUniv Store account.'
                    : 'Access your orders, claimed vouchers, wishlist, and saved cart.'}
              </p>

              {error && (
                <div className="error-banner" role="alert">
                  <Icon name="alert" size={18} />
                  <p>{error}</p>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)}>
                {mode === 'register' && (
                  <>
                    <label>
                      Full name *
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your full name"
                      />
                    </label>
                    <label>
                      Student ID <small>OPTIONAL</small>
                      <input
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        placeholder="e.g. 0122025"
                      />
                    </label>
                  </>
                )}

                {mode !== 'reset' && (
                  <label>
                    Email address *
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@president.ac.id"
                    />
                  </label>
                )}

                {mode === 'register' && (
                  <label>
                    Phone number *
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+62 812..."
                    />
                  </label>
                )}

                {mode !== 'forgot' && (
                  <label>
                    {mode === 'reset' ? 'New password *' : 'Password *'}
                    <div className="password">
                      <input
                        required
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        <Icon name="eye" size={19} />
                      </button>
                    </div>
                  </label>
                )}

                {(mode === 'register' || mode === 'reset') && (
                  <label>
                    Confirm password *
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                    />
                  </label>
                )}

                {mode === 'login' && (
                  <div className="forgot-row">
                    <Link to="/forgot-password" className="forgot-link">
                      Forgot password?
                    </Link>
                  </div>
                )}

                {mode === 'register' && (
                  <label className="terms">
                    <input required type="checkbox" />
                    <span>
                      I agree to provide accurate contact information for order fulfillment and
                      notifications.
                    </span>
                  </label>
                )}

                <button className="primary-wide" type="submit" disabled={submitting}>
                  {submitting
                    ? 'Please wait...'
                    : mode === 'register'
                      ? 'Create account'
                      : mode === 'forgot'
                        ? 'Send reset link'
                        : mode === 'reset'
                          ? 'Update password'
                          : 'Log in'}
                </button>
              </form>

              {(mode === 'login' || mode === 'register') && (
                <p className="auth-switch">
                  {mode === 'login' ? 'New to PresUniv Store?' : 'Already have an account?'}{' '}
                  <Link to={mode === 'login' ? '/register' : '/login'}>
                    {mode === 'login' ? 'Create account' : 'Log in'}
                  </Link>
                </p>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
