# PresUniv Store

Official President University merchandise store built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS 4**, **React Router**, and **Supabase** (PostgreSQL, Auth, Storage, and Row Level Security). It is fully responsive across mobile, tablet, and desktop screens and installable as a **Progressive Web App (PWA)**.

---

## Key Features

- **Cross-Platform Responsive UI**: Preserves the PresUniv Store navy, red, cream, and white brand identity across phones (320px–430px), tablets (768px), laptops (1024px), and wide desktops (1440px+).
- **URL-Based Routing (React Router)**: Refreshable, shareable URLs for every page including `/shop`, `/product/:id`, `/cart`, `/vouchers`, `/checkout`, `/orders/:id`, `/custom`, `/profile`, `/about`, `/help`, and `/admin`.
- **Supabase Backend & Security**:
  - Relational schema with normalized tables, foreign keys, indexes, and constraints.
  - Row Level Security (RLS) on every table.
  - Transactional PostgreSQL RPCs (`create_order`, `claim_voucher`, `submit_payment_proof`, `cancel_own_order`, `admin_review_payment`, `admin_update_order_status`, `admin_get_dashboard_stats`).
  - Manual bank transfer workflow with admin-configurable bank account settings (no hardcoded bank credentials).
  - Private Supabase Storage buckets for payment proofs and custom merch reference uploads with signed URLs.
- **Role-Based Admin Dashboard (`/admin`)**:
  - Sales & order KPIs, order status management, payment proof review (verify/reject), product & variant CRUD with image upload, categories, vouchers, custom inquiries, customer list & notification broadcast, and store/bank settings.
- **Installable PWA**: Web App Manifest, branded SVG/PNG/maskable/Apple touch icons, offline fallback page (`/offline.html`), and a service worker that safely caches only public static assets (never private account data, orders, checkout, or Supabase API calls).

---

## 1. Required Software

- **Node.js** `22.x` (or `20.19+`)
- **pnpm** `10.x` (or later) — enable via `corepack enable` or `npm install -g pnpm`
- **Git** (optional, for version control and Vercel deployment)
- A **Supabase** account and project ([supabase.com](https://supabase.com))

---

## 2. Install Dependencies

```bash
pnpm install
```

---

## 3. Run the Development Server

```bash
pnpm dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

> **Note:** The previous dependency on `./.figma/make/site.json` has been completely removed from `vite.config.ts`. The app runs independently of Figma Make.

---

## 4. Create a Supabase Project

1. Go to [app.supabase.com](https://app.supabase.com) and create a new project.
2. Wait until the project finishes provisioning.
3. Navigate to **Project Settings → API** and copy:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **anon public** key

> **Security:** Never place your `service_role` key in frontend code or `.env` variables prefixed with `VITE_`.

---

## 5. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Fill in your credentials:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

---

## 6. Execute SQL Migrations & Seed Data

Open **Supabase Dashboard → SQL Editor** and execute the following files **in exact order**:

1. `supabase/migrations/001_schema.sql` — Creates all 15 tables, constraints, indexes, and `updated_at` triggers.
2. `supabase/migrations/002_rls_and_storage.sql` — Creates auth profile trigger, role-escalation guard, RLS policies for every table, and Storage buckets + policies.
3. `supabase/migrations/003_functions.sql` — Creates transactional RPC functions for vouchers, order creation, payment proof submission/review, order cancellation, status updates, and admin stats.
4. `supabase/seed.sql` — Seeds initial store settings (with blank bank fields), 4 categories, 6 sample university products, 15 variants, and 3 vouchers.

Re-running `seed.sql` is safe thanks to `ON CONFLICT DO NOTHING`.

---

## 7. Supabase Storage Configuration

Migration `002_rls_and_storage.sql` automatically creates 4 Storage buckets with RLS policies:

| Bucket | Visibility | Size Limit | Purpose |
| --- | --- | --- | --- |
| `product-images` | Public read / Admin write | 5 MB | Product catalog photos |
| `avatars` | Public read / Owner write | 2 MB | User profile photos |
| `payment-proofs` | **Private** (Owner & Admin) | 5 MB | Bank transfer receipts (viewed via signed URLs) |
| `custom-references` | **Private** (Owner/Guest upload, Owner & Admin read) | 5 MB | Custom merch artwork & reference files |

Verify these appear under **Supabase Dashboard → Storage**.

### Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**, add:
- **Site URL**: Your production URL (e.g. `https://presuniv-store.vercel.app`)
- **Redirect URLs**:
  - `http://localhost:5173/profile`
  - `http://localhost:5173/login`
  - `http://localhost:5173/reset-password`
  - `https://your-domain.vercel.app/profile`
  - `https://your-domain.vercel.app/login`
  - `https://your-domain.vercel.app/reset-password`

---

## 8. Create the First Administrator Account Securely

Public registration **always** assigns `role = 'customer'`, and a database trigger prevents users from changing their own role.

To promote your first administrator:

1. Register a normal account through the app at `/register` (and confirm your email if email confirmation is enabled in Supabase).
2. Open **Supabase Dashboard → SQL Editor** and run (replace with your email):

```sql
update public.profiles
set role = 'admin'
where email = 'admin@president.ac.id';
```

3. Refresh the app. You will now see the **Admin** link in the navigation bar and can access `/admin`.
4. Open **Admin → Store Settings** and configure your real bank name, account holder name, account number, pickup location, hours, and contact details.

---

## 9. Typecheck & Production Build

```bash
pnpm run typecheck
pnpm build
pnpm preview
```

The production build outputs to `dist/`.

---

## 10. Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [vercel.com/new](https://vercel.com/new).
3. Vercel automatically reads `vercel.json` (`pnpm build`, output `dist`, SPA rewrites, and cache/security headers).
4. In **Project Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**.
6. After deployment, update your Supabase **Authentication → URL Configuration** with your live Vercel URL.

---

## 11. Install as a PWA

Once served over HTTPS (such as your Vercel URL):

- **Android (Chrome/Edge)**: Tap the **Install App** button in the app or browser menu → *Install app*.
- **iPhone / iPad (Safari)**: Tap **Share → Add to Home Screen**.
- **Windows / macOS (Chrome/Edge)**: Click the install icon in the browser address bar or use the **Install App** button in the header/footer.

The service worker automatically registers in production builds (`import.meta.env.PROD`).

---

## Project Structure

```text
├── public/
│   ├── assets/                 # Original PresUniv product & hero imagery
│   ├── icons/                  # Branded PWA icons (SVG, 192, 512, maskable, apple-touch)
│   ├── favicon.png
│   ├── manifest.webmanifest    # PWA manifest
│   ├── offline.html            # Offline fallback page
│   └── sw.js                   # Static-only service worker
├── supabase/
│   ├── migrations/
│   │   ├── 001_schema.sql
│   │   ├── 002_rls_and_storage.sql
│   │   └── 003_functions.sql
│   └── seed.sql
├── src/
│   ├── components/             # Layout, Header/Footer, BottomNav, ProductUI, Icons, ProtectedRoute
│   ├── contexts/               # AuthContext, StoreContext, CartContext
│   ├── lib/                    # supabase.ts, api.ts, format.ts, usePageMeta.ts, usePwaInstall.ts
│   ├── pages/                  # All customer pages + admin/AdminDashboardPage.tsx
│   ├── types/database.ts
│   ├── App.tsx                 # React Router configuration
│   ├── index.css               # Core PresUniv Store visual theme
│   ├── responsive.css          # Tablet, desktop, wide-screen, and new module styles
│   └── main.tsx                # React entrypoint + production SW registration
├── .env.example
├── vercel.json
├── vite.config.ts
└── package.json
```
