# Build From BASE

Mobile-first web application for **Build From BASE (BFB)** — an independent learning platform for product thinking, UX/UI design, and building web and mobile apps, alongside upcoming founder products and 1-to-1 consulting.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6** (build & local dev server)
- **React Router (`react-router-dom`)** for semantic client-side routes (`/`, `/consulting`, `/courses`, `/about`, `/booking/success`)
- **@fontsource-variable/inter** for bundled, offline-safe `Inter` typography
- **Modular CSS** (centralised CSS custom property design tokens + CSS Modules per component)

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node `v24.18.0` and npm `11.16.0`)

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
├── index.html                  # Document shell, viewport-fit=cover, theme-color
├── src/
│   ├── main.tsx                # Global stylesheet & font entry point
│   ├── App.tsx                 # Route definitions & layout shell
│   ├── assets/                 # Extracted, retina-sized brand, hero, product & founder imagery
│   ├── styles/
│   │   ├── tokens.css          # Canonical BFB colours, type scale, spacing, radii & focus ring
│   │   ├── reset.css           # Accessible reset & skip-to-content helpers
│   │   ├── typography.css      # Shared page/section/card type classes
│   │   ├── layout.css          # Page containers & section rhythm
│   │   └── motion.css          # Reduced-motion media query support
│   ├── data/
│   │   ├── navigation.ts       # Desktop nav, mobile bottom nav & social destinations
│   │   ├── products.ts         # Hero trust items, Upcoming Apps, 6D framework, Contact info
│   │   ├── consulting.ts       # Mock session slots, topics & demo checkout metadata
│   │   ├── curriculum.ts       # 17 lessons & 245 documented topics
│   │   └── about.ts            # Founder quote, biography & profile links
│   ├── services/
│   │   └── bookingService.ts   # Date bounds, formatting, field validation & demo reference generator
│   ├── state/
│   │   └── BookingContext.tsx  # Persistent multi-step consultation booking state
│   ├── components/
│   │   ├── ui/                 # Button, FormField, StatusPill, Stepper
│   │   ├── layout/             # Header, DesktopNav, MobileBottomNav, SocialLinks, Footer
│   │   ├── home/               # HeroSection, ProductCard, SixDFramework, ConnectSection
│   │   ├── consulting/         # BookingFlow, BookingSummary, TimeSlotSelector
│   │   └── course/             # CourseMetaPills, LessonCard
│   └── pages/
│       ├── HomePage.tsx
│       ├── ConsultingPage.tsx
│       ├── BookingSuccessPage.tsx
│       ├── CoursesPage.tsx
│       └── AboutPage.tsx
└── docs/
    ├── DESIGN_SYSTEM.md        # Token & component reference
    └── QA_REPORT.md            # Viewport & interaction test report
```

- **Design System**: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- **QA & Viewport Report**: [docs/QA_REPORT.md](docs/QA_REPORT.md)
- **Development Roadmap**: [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)
- **Phase 2 Backend & DB Architecture**: [docs/BACKEND_ARCHITECTURE.md](docs/BACKEND_ARCHITECTURE.md)
- **Phase 2 Security Review Report**: [docs/SECURITY_REVIEW_REPORT.md](docs/SECURITY_REVIEW_REPORT.md)
- **Supabase Setup Checklist**: [docs/SUPABASE_SETUP_GUIDE.md](docs/SUPABASE_SETUP_GUIDE.md)

## Known Limitations & Future Integrations

- **Mock consultation availability & demo payment**: `/consulting` and `/booking/success` use illustrative mock dates/slots and simulated ₹999 demo confirmation references (`BFB-DEMO-*`). No real calendar reservation, payment collection, or backend persistence occurs.
- **Course curriculum status**: All 17 lessons (245 topics) in `/courses` are marked `Coming soon` and are non-interactive until lesson content and workbooks are published.
- **No authentication or tracking**: Public learning access requires no login, and no analytics, visitor tracking, or `localStorage` persistence of personal booking details is included.
- **Future integration boundary**: Replace `src/services/bookingService.ts` and `src/state/BookingContext.tsx` when connecting a live scheduling API, payment gateway, and privacy-reviewed persistence layer.
