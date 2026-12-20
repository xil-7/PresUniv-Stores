import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { SupabaseConfigNotice } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import { uploadAvatar } from '@/lib/api'
import { getFriendlyError, getInitials } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import { usePwaInstall } from '@/lib/usePwaInstall'

export function ProfilePage() {
  usePageMeta('Profile', 'Manage your PresUniv Store account, orders, wishlist, and vouchers.')
  const navigate = useNavigate()
  const { user, profile, isAdmin, isConfigured, signOut, updateProfile } = useAuth()
  const { showToast, unreadNotifications } = useStore()
  const { canInstall, isInstalled, install } = usePwaInstall()

  const [editing, setEditing] = useState(false)
  const [fullName, setFullName] = useState(profile?.full_name || '')
  const [phone, setPhone] = useState(profile?.phone || '')
  const [studentId, setStudentId] = useState(profile?.student_id || '')
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarRef = useRef<HTMLInputElement>(null)

  const openEdit = () => {
    setFullName(profile?.full_name || '')
    setPhone(profile?.phone || '')
    setStudentId(profile?.student_id || '')
    setEditing(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        student_id: studentId.trim() || null,
      })
      setEditing(false)
      showToast('Profile updated successfully.', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    if (file.size > 2 * 1024 * 1024) {
      showToast('Avatar image must be 2 MB or smaller.', 'error')
      return
    }
    setUploadingAvatar(true)
    try {
      const url = await uploadAvatar(user.id, file)
      await updateProfile({ avatar_url: url })
      showToast('Profile photo updated.', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleLogout = async () => {
    try {
      await signOut()
      showToast('Signed out successfully.', 'info')
      navigate('/')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    }
  }

  if (!user) {
    return (
      <div className="screen with-nav">
        <div className="mobile-only-topbar">
          <TopBar title="Profile" />
        </div>
        <main className="content logged-out page-container">
          {!isConfigured && <SupabaseConfigNotice />}
          <div className="logged-out-card">
            <div className="avatar outline">
              <Icon name="user" size={38} />
            </div>
            <h1>Welcome, PresUnivers!</h1>
            <p>Sign in to track orders, save favorites, claim vouchers, and manage your account.</p>
            <div className="auth-btn-group">
              <Link to="/login" className="primary-wide btn-link-center">
                Log in
              </Link>
              <Link to="/register" className="secondary-wide btn-link-center">
                Create account
              </Link>
            </div>
            <div className="guest-links">
              <Link to="/about" className="menu-row-link">
                <Icon name="info" />
                <span>
                  <b>About PresUniv Store</b>
                  <small>Store location, hours, and contact</small>
                </span>
                <Icon name="arrow" />
              </Link>
              <Link to="/help" className="menu-row-link">
                <Icon name="help" />
                <span>
                  <b>Community &amp; Help</b>
                  <small>Reviews, size guide, and FAQ</small>
                </span>
                <Icon name="arrow" />
              </Link>
              {canInstall && (
                <button type="button" onClick={() => void install()}>
                  <Icon name="download" />
                  <span>
                    <b>Install App</b>
                    <small>Add PresUniv Store to your home screen or desktop</small>
                  </span>
                  <Icon name="arrow" />
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    )
  }

  const menuItems = [
    { icon: 'orders', title: 'My Orders', sub: 'Track orders and upload payment proof', to: '/orders' },
    { icon: 'ticket', title: 'My Vouchers', sub: 'Available, claimed, and redeemed offers', to: '/vouchers' },
    { icon: 'heart', title: 'Wishlist', sub: 'Your saved merchandise', to: '/wishlist' },
    {
      icon: 'bell',
      title: 'Notifications',
      sub: unreadNotifications > 0 ? `${unreadNotifications} unread updates` : 'Order & store updates',
      to: '/notifications',
    },
    { icon: 'custom', title: 'Custom Requests', sub: 'Submit or track custom inquiries', to: '/custom' },
    { icon: 'help', title: 'Community & Help', sub: 'Reviews, size guide, and FAQ', to: '/help' },
    { icon: 'info', title: 'About PresUniv Store', sub: 'Store location and contact', to: '/about' },
  ]

  return (
    <div className="screen with-nav profile-screen">
      <div className="mobile-only-topbar">
        <TopBar title="Profile" />
      </div>

      <main className="content page-container">
        <div className="profile-layout">
          <div className="profile-sidebar">
            <section className="profile-card">
              <button
                type="button"
                className="avatar avatar-upload-btn"
                onClick={() => avatarRef.current?.click()}
                disabled={uploadingAvatar}
                title="Change profile photo"
              >
                {profile?.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.full_name} className="avatar-img" />
                ) : (
                  getInitials(profile?.full_name || user.email)
                )}
              </button>
              <input
                ref={avatarRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(e) => void handleAvatarChange(e)}
              />
              <div>
                <span>{isAdmin ? 'ADMINISTRATOR' : 'PRESUNIVERS MEMBER'}</span>
                <h2>{profile?.full_name || 'Member'}</h2>
                <p>{profile?.email || user.email}</p>
                {profile?.student_id && <p>ID: {profile.student_id}</p>}
              </div>
              <button type="button" onClick={openEdit}>
                Edit
              </button>
            </section>

            {isAdmin && (
              <Link to="/admin" className="admin-banner-link">
                <Icon name="shield" size={20} />
                <div>
                  <b>Administrator Dashboard</b>
                  <small>Manage products, orders, payments &amp; vouchers</small>
                </div>
                <Icon name="arrow" size={18} />
              </Link>
            )}

            {editing && (
              <form className="form-card profile-edit-form" onSubmit={(e) => void handleSave(e)}>
                <h3>Edit Account Details</h3>
                <label>
                  Full name *
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </label>
                <label style={{ marginTop: 10 }}>
                  Phone number
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+62..." />
                </label>
                <label style={{ marginTop: 10 }}>
                  Student ID (optional)
                  <input
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. 0122025"
                  />
                </label>
                <div className="edit-btn-row">
                  <button type="button" className="secondary-wide" onClick={() => setEditing(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="primary-wide" disabled={saving}>
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {canInstall && (
              <button type="button" className="secondary-wide install-btn-inline" onClick={() => void install()}>
                <Icon name="download" size={17} /> Install PresUniv Store App
              </button>
            )}
            {isInstalled && <p className="installed-pill">✓ App installed on this device</p>}

            <button type="button" className="logout-button" onClick={() => void handleLogout()}>
              <Icon name="logout" size={19} />
              Log out
            </button>
          </div>

          <div className="profile-menu-col">
            <div className="profile-menu">
              {menuItems.map((item) => (
                <Link key={item.title} to={item.to} className="menu-row-link">
                  <span className="menu-icon">
                    <Icon name={item.icon} size={20} />
                  </span>
                  <span>
                    <b>{item.title}</b>
                    <small>{item.sub}</small>
                  </span>
                  <Icon name="arrow" size={17} />
                </Link>
              ))}
            </div>
            <p className="app-version">PresUniv Store · Production Web App</p>
          </div>
        </div>
      </main>
    </div>
  )
}
