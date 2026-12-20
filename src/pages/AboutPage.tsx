import { useState } from 'react'
import { Icon } from '@/components/Icons'
import { TopBar } from '@/components/Layout'
import { Logo } from '@/components/ProductUI'
import { useStore } from '@/contexts/StoreContext'
import { usePageMeta } from '@/lib/usePageMeta'
import { usePwaInstall } from '@/lib/usePwaInstall'

export function AboutPage() {
  usePageMeta('About & Contact', 'Learn about PresUniv Store, campus pickup location, operating hours, and how to install the app.')
  const { storeSettings } = useStore()
  const { canInstall, isInstalled, install } = usePwaInstall()
  const [showLocation, setShowLocation] = useState(true)

  return (
    <div className="screen">
      <div className="mobile-only-topbar">
        <TopBar title="About & Contact" backTo="/profile" />
      </div>

      <main className="content about-content page-container">
        <section className="about-hero">
          <Logo light />
          <h1>Pride in every detail.</h1>
          <p>
            The digital home for President University merchandise, academic supplies, and custom
            campus apparel.
          </p>
        </section>

        <div className="two-col-layout about-grid">
          <section className="about-copy-card">
            <span className="small-kicker">OUR STORE</span>
            <h2>Made for the PresUnivers community.</h2>
            <p>
              PresUniv Store brings official merchandise, drinkware, academic stationery, and
              organization custom orders together in one seamless experience across mobile, tablet,
              and desktop devices.
            </p>

            <div className="contact-cards">
              <div>
                <Icon name="map" />
                <span>
                  <b>Store Pickup Location</b>
                  <p>{storeSettings.pickup_location}</p>
                </span>
              </div>
              <div>
                <Icon name="orders" />
                <span>
                  <b>Operating Hours</b>
                  <p>{storeSettings.store_hours}</p>
                </span>
              </div>
              {storeSettings.instagram_handle && (
                <div>
                  <Icon name="profile" />
                  <span>
                    <b>Instagram</b>
                    <p>{storeSettings.instagram_handle}</p>
                  </span>
                </div>
              )}
              {storeSettings.contact_email && (
                <div>
                  <Icon name="help" />
                  <span>
                    <b>Email Support</b>
                    <p>{storeSettings.contact_email}</p>
                  </span>
                </div>
              )}
              {storeSettings.contact_phone && (
                <div>
                  <Icon name="info" />
                  <span>
                    <b>Phone / WhatsApp</b>
                    <p>{storeSettings.contact_phone}</p>
                  </span>
                </div>
              )}
            </div>
          </section>

          <div>
            <section className="about-location-card">
              <div className="about-map">
                <Icon name="map" size={38} />
                <span>PRESUNIV STORE</span>
              </div>
              <div className="about-location-details">
                <h3>President University Store</h3>
                <p>
                  <Icon name="map" size={17} />
                  {storeSettings.pickup_location}
                </p>
                <span className="about-location-badge">Campus Pickup Point</span>
                <button
                  type="button"
                  className="about-location-button"
                  onClick={() => setShowLocation(!showLocation)}
                >
                  {showLocation ? 'Hide Details' : 'View Location Details'}
                  <Icon name="arrow" size={15} />
                </button>
                {showLocation && (
                  <div className="about-location-extra">
                    <b>Store Hours</b>
                    <p>{storeSettings.store_hours}</p>
                    <small>Bring your order reference when collecting pickup orders.</small>
                  </div>
                )}
              </div>
            </section>

            <section className="future-section" style={{ marginTop: 18 }}>
              <div className="future-kicker">INSTALLABLE APP</div>
              <h2>Get PresUniv Store App</h2>
              <p className="future-description">
                Install PresUniv Store directly on Android, iPhone/iPad, Windows, or macOS without
                downloading from an app store.
              </p>
              {canInstall ? (
                <button type="button" className="future-primary" onClick={() => void install()}>
                  Install App Now
                </button>
              ) : isInstalled ? (
                <p className="field-success">PresUniv Store is installed on this device.</p>
              ) : (
                <p className="muted-sm">
                  On Chrome/Edge: click the install icon in the address bar. On Safari (iPhone/iPad):
                  tap <b>Share → Add to Home Screen</b>.
                </p>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
