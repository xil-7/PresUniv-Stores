import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { ProductImage, SectionHead, SupabaseConfigNotice } from '@/components/ProductUI'
import { useAuth } from '@/contexts/AuthContext'
import { useStore } from '@/contexts/StoreContext'
import { fetchMyInquiries, submitCustomInquiry } from '@/lib/api'
import { formatDate, getFriendlyError, getInquiryStatusLabel } from '@/lib/format'
import { usePageMeta } from '@/lib/usePageMeta'
import type { CustomInquiry } from '@/types/database'

export function CustomMerchPage() {
  usePageMeta(
    'Custom Merchandise',
    'Request custom apparel, drinkware, and event kits for President University student organizations and events.',
  )
  const { user, profile } = useAuth()
  const { isConfigured, showToast } = useStore()

  const [started, setStarted] = useState(false)
  const [submittedRef, setSubmittedRef] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [myInquiries, setMyInquiries] = useState<CustomInquiry[]>([])

  const [customerName, setCustomerName] = useState(profile?.full_name || '')
  const [customerEmail, setCustomerEmail] = useState(profile?.email || user?.email || '')
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '')
  const [organization, setOrganization] = useState('')
  const [eventName, setEventName] = useState('')
  const [merchType, setMerchType] = useState('')
  const [quantity, setQuantity] = useState('50')
  const [budget, setBudget] = useState('')
  const [deadline, setDeadline] = useState('')
  const [description, setDescription] = useState('')
  const [additionalNotes, setAdditionalNotes] = useState('')
  const [refFile, setRefFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (profile) {
      if (!customerName && profile.full_name) setCustomerName(profile.full_name)
      if (!customerEmail && profile.email) setCustomerEmail(profile.email)
      if (!customerPhone && profile.phone) setCustomerPhone(profile.phone)
    }
  }, [profile, customerName, customerEmail, customerPhone])

  useEffect(() => {
    if (!isConfigured || !user) return
    fetchMyInquiries(user.id)
      .then(setMyInquiries)
      .catch(() => {})
  }, [isConfigured, user, submittedRef])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      showToast('Reference image must be 5 MB or smaller.', 'error')
      return
    }
    setRefFile(file)
    setPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isConfigured) {
      showToast('Connect Supabase to submit custom inquiries.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await submitCustomInquiry({
        userId: user?.id ?? null,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        organization,
        event_name: eventName,
        merchandise_type: merchType,
        quantity: Number(quantity) || 1,
        budget,
        deadline: deadline || undefined,
        description,
        additional_notes: additionalNotes,
        referenceFile: refFile,
      })
      setSubmittedRef(res.inquiry_reference)
      setRefFile(null)
      setPreview('')
      showToast('Custom merchandise inquiry submitted!', 'success')
    } catch (err) {
      showToast(getFriendlyError(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedRef) {
    return (
      <div className="screen inquiry-confirm">
        <div className="inquiry-confirm-card">
          <div className="inquiry-icon">
            <Icon name="check" size={34} />
          </div>
          <span>INQUIRY RECEIVED</span>
          <h1>Your idea is in good hands.</h1>
          <p>
            The PresUniv Store team has saved your request and will contact you using the details
            provided.
          </p>
          <div className="reference">
            <span>INQUIRY REFERENCE</span>
            <strong>{submittedRef}</strong>
          </div>
          <button
            type="button"
            className="primary-wide"
            onClick={() => {
              setSubmittedRef(null)
              setStarted(false)
            }}
          >
            Back to Custom
          </button>
          <Link to="/" className="text-button btn-link-center">
            Return to home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="screen with-nav">
      <div className="mobile-only-topbar custom-page-header">
        <TopBar title="Custom Merch" />
      </div>

      <main className="content custom-content page-container">
        {!isConfigured && <SupabaseConfigNotice />}

        {!started ? (
          <>
            <div className="custom-landing-grid">
              <section className="custom-hero">
                <img src="/assets/presuniv-hero.png" alt="Custom university merchandise" />
                <div />
                <span>
                  FROM YOUR IDEA
                  <br />
                  TO CAMPUS ICON
                </span>
              </section>

              <section className="custom-intro">
                <span>CUSTOM FOR EVERY COMMUNITY</span>
                <h1>Make something uniquely yours.</h1>
                <p>
                  For student organizations, event committees, campus communities, and special
                  occasions. Upload references and receive a tailored quotation from the store
                  team.
                </p>
                <div className="how-it-works">
                  {[
                    'Share your idea & design references',
                    'Store team reviews specifications & quantity',
                    'Receive quote & confirm production schedule',
                  ].map((t, i) => (
                    <div key={t}>
                      <span>0{i + 1}</span>
                      <p>{t}</p>
                    </div>
                  ))}
                </div>
                <button type="button" className="primary-wide" onClick={() => setStarted(true)}>
                  Start your custom request
                </button>
              </section>
            </div>

            <section className="home-section">
              <SectionHead title="Popular custom categories" />
              <div className="custom-examples">
                {[
                  ['Apparel', 'hoodie'],
                  ['Event kits', 'notebook'],
                  ['Drinkware', 'tumbler'],
                ].map(([t, c]) => (
                  <div key={t}>
                    <ProductImage crop={c} alt={t} />
                    <b>{t}</b>
                  </div>
                ))}
              </div>
            </section>

            {user && myInquiries.length > 0 && (
              <section className="home-section">
                <SectionHead title="My Previous Inquiries" />
                <div className="orders-grid">
                  {myInquiries.map((inq) => (
                    <article key={inq.id} className="order-card">
                      <div className="order-meta">
                        <span>{inq.inquiry_reference}</span>
                        <span className="order-status">
                          {getInquiryStatusLabel(inq.status).toUpperCase()}
                        </span>
                      </div>
                      <div className="inquiry-row-body">
                        <h3>{inq.merchandise_type} · {inq.quantity} pcs</h3>
                        <p>{inq.organization || inq.event_name || inq.description.slice(0, 80)}</p>
                        {inq.admin_notes && (
                          <p className="field-success">Store note: {inq.admin_notes}</p>
                        )}
                        <small>{formatDate(inq.created_at)}</small>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="custom-form-wrap">
            <div className="form-intro">
              <button
                type="button"
                className="text-link"
                onClick={() => setStarted(false)}
                style={{ marginBottom: 10 }}
              >
                ← Back to overview
              </button>
              <span>NEW INQUIRY</span>
              <h1>Tell us about your idea.</h1>
              <p>Fields marked * help our team prepare an accurate estimate.</p>
            </div>

            <form className="custom-form form-card" onSubmit={(e) => void handleSubmit(e)}>
              <h3>Contact information</h3>
              <label>
                Customer name *
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                />
              </label>
              <div className="split-fields">
                <label>
                  Email *
                  <input
                    required
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </label>
                <label>
                  Phone number *
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+62"
                  />
                </label>
              </div>

              <h3>Request details</h3>
              <div className="split-fields">
                <label>
                  Organization or committee
                  <input
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="e.g. Student Council"
                  />
                </label>
                <label>
                  Event name
                  <input
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="Optional"
                  />
                </label>
              </div>
              <div className="split-fields">
                <label>
                  Merchandise type *
                  <select
                    required
                    value={merchType}
                    onChange={(e) => setMerchType(e.target.value)}
                  >
                    <option value="" disabled>
                      Select type
                    </option>
                    <option value="Apparel">Apparel</option>
                    <option value="Drinkware">Drinkware</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Event kit">Event kit</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label>
                  Est. quantity *
                  <input
                    required
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="50"
                  />
                </label>
              </div>
              <div className="split-fields">
                <label>
                  Preferred budget
                  <input
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="e.g. Rp150.000 / pcs"
                  />
                </label>
                <label>
                  Required deadline
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </label>
              </div>
              <label>
                Customization details *
                <textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your idea, colors, placement, sizing, and other details..."
                  rows={4}
                />
              </label>

              <h3>Design references</h3>
              <input
                ref={inputRef}
                type="file"
                accept="image/*,application/pdf"
                hidden
                onChange={handleFile}
              />
              {preview ? (
                <div className="upload-preview">
                  {refFile?.type === 'application/pdf' ? (
                    <div className="pdf-badge">PDF Reference: {refFile.name}</div>
                  ) : (
                    <img src={preview} alt="Uploaded reference" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPreview('')
                      setRefFile(null)
                    }}
                    aria-label="Remove reference"
                  >
                    <Icon name="close" size={18} />
                  </button>
                  <span>{refFile?.name || 'Reference ready'}</span>
                </div>
              ) : (
                <button
                  type="button"
                  className="upload-zone"
                  onClick={() => inputRef.current?.click()}
                >
                  <Icon name="upload" size={27} />
                  <b>Upload design or reference</b>
                  <span>PNG, JPG, WebP, or PDF · max 5 MB</span>
                </button>
              )}

              <label>
                Additional notes
                <textarea
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="Anything else the team should know?"
                  rows={3}
                />
              </label>
              <button className="primary-wide" type="submit" disabled={submitting}>
                {submitting ? 'Submitting inquiry...' : 'Submit custom inquiry'}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  )
}
