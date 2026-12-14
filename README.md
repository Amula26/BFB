# Build From BASE

Mobile-first web application for **Build From BASE (BFB)** — an independent learning platform for product thinking, UX/UI design, and building web and mobile apps, alongside upcoming founder products and 1-to-1 consulting, backed dynamically by **Supabase (PostgreSQL + Data API + Edge Functions)**.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6** (build & local dev server)
- **React Router (`react-router-dom`)** for semantic client-side routes (`/`, `/consulting`, `/courses`, `/about`, `/booking/success`)
- **Supabase (`@supabase/supabase-js`)** for public CMS content, PostgreSQL Row Level Security, and Deno Edge Functions
- **@fontsource-variable/inter** for bundled, offline-safe `Inter` typography
- **Modular CSS** (centralised CSS custom property design tokens + CSS Modules per component)

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node `v24.18.0` and npm `11.16.0`)
- Configured `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (see [`.env.example`](.env.example))

### Installation

```bash
npm install
```

*(On Windows PowerShell if `npm.ps1` script execution is restricted, run `npm.cmd install`.)*

### Development Server

```bash
npm run dev
```

### Typecheck & Production Build

```bash
npm run typecheck
npm run build
npm run preview
```

## Project Structure

```text
├── index.html                        # Document shell, viewport-fit=cover, theme-color
├── public/assets/                    # Brand, hero, product & founder imagery referenced by DB URLs
├── src/
│   ├── main.tsx                      # Global stylesheet & font entry point
│   ├── App.tsx                       # Route definitions, SiteContentProvider & shell
│   ├── lib/
│   │   └── supabaseClient.ts         # Supabase client & Edge Function HTTP helper
│   ├── types/
│   │   └── cms.ts                    # Strongly-typed CMS models
│   ├── styles/
│   │   ├── tokens.css                # Canonical BFB colours, type scale, spacing, radii & focus ring
│   │   ├── reset.css                 # Accessible reset & skip-to-content helpers
│   │   ├── typography.css            # Shared page/section/card type classes
│   │   ├── layout.css                # Page containers & section rhythm
│   │   └── motion.css                # Reduced-motion media query support
│   ├── services/
│   │   ├── contentService.ts         # Parallel Supabase Data API queries for all CMS tables
│   │   └── bookingService.ts         # Edge Function booking, availability & confirmation service
│   ├── state/
│   │   ├── SiteContentContext.tsx    # App-wide Supabase CMS loader & retry error handling
│   │   └── BookingContext.tsx        # Live availability + multi-step booking state
│   ├── components/
│   │   ├── ui/                       # Button, FormField, StatusPill, Stepper
│   │   ├── layout/                   # Header, DesktopNav, MobileBottomNav, SocialLinks, Footer
│   │   ├── home/                     # HeroSection, ProductCard, SixDFramework, ConnectSection
│   │   ├── consulting/               # BookingFlow, BookingSummary, TimeSlotSelector
│   │   └── course/                   # CourseMetaPills, LessonCard
│   └── pages/
│       ├── HomePage.tsx
│       ├── ConsultingPage.tsx
│       ├── BookingSuccessPage.tsx
│       ├── CoursesPage.tsx
│       └── AboutPage.tsx
├── supabase/
│   ├── migrations/                   # Applied Supabase schema, CMS, seed & privilege migrations
│   ├── fresh-setup/                  # Clean non-destructive baseline migrations for fresh environments
│   └── functions/                    # Deployed Edge Functions (get-availability, create-booking, verify-payment, get-booking-confirmation, payment-webhook)
└── docs/
    ├── DESIGN_SYSTEM.md              # Token & component reference
    └── QA_REPORT.md                  # Viewport & backend integration QA report
```

- **Design System**: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- **QA & Viewport Report**: [docs/QA_REPORT.md](docs/QA_REPORT.md)
- **Development Roadmap**: [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)
- **Backend & DB Architecture**: [docs/BACKEND_ARCHITECTURE.md](docs/BACKEND_ARCHITECTURE.md)
- **Security Review Report**: [docs/SECURITY_REVIEW_REPORT.md](docs/SECURITY_REVIEW_REPORT.md)
- **Supabase Setup Checklist**: [docs/SUPABASE_SETUP_GUIDE.md](docs/SUPABASE_SETUP_GUIDE.md)

## Known Limitations & Future Integrations

- **Demo payment mode (`demo_verified`)**: `/consulting` queries real Supabase availability (`get-availability`), reserves real PostgreSQL booking holds (`create-booking`), and confirms bookings transactionally via `verify-payment`, while checkout runs in `demo_verified` mode until live Razorpay secrets (`PAYMENT_MODE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) are configured.
- **Course curriculum status**: All 17 lessons (245 topics) in PostgreSQL (`course_lessons`, `course_topics`) are seeded with `is_locked = true` (`Coming soon`) until full lesson content and workbooks are authored.
- **No forced authentication**: Public learning access requires no login; admin policies use `public.admin_users` + `private.is_admin()` for future founder management tools.
