# Build From BASE — Development Roadmap

**Strategic Direction:** *Build the product first. Integrate the services second. Make it installable later. Launch on Google Play last.*

This document tracks the 9-stage product engineering roadmap for **Build From BASE (BFB)**. The immediate priority is delivering a complete, tested, production-ready web application (frontend, database, and backend) before any PWA or Android packaging work begins.

---

## Current Phase Overview

| Stage | Phase | Status | Scope Summary |
|---|---|---|---|
| 1 | Frontend completion | **Complete (Phase 1)** | Mobile-first React + TypeScript + Vite app, design tokens, all 4 pages, prototype booking flow |
| 2 | Database design | **Planned (Phase 2 — Proposed)** | PostgreSQL schema for consultation rules, overrides, bookings, and payment records |
| 3 | Backend implementation | **Planned (Phase 2)** | TypeScript API, slot locking, validation, admin endpoints, transactional emails |
| 4 | Frontend/backend integration | **Planned (Phase 3)** | Replace mock booking adapter with live API, loading/error/empty states, end-to-end verification |
| 5 | Security and testing | **Planned (Phase 3)** | Input validation, rate limiting, webhook signature checks, accessibility & Android browser QA |
| 6 | Production web deployment | **Planned (Phase 3)** | HTTPS production hosting, custom domain, environment separation, smoke verification |
| 7 | Future PWA implementation | **Deferred (Future Phase)** | Web App Manifest, Service Worker, offline fallback, installability criteria |
| 8 | Future Android packaging | **Deferred (Future Phase)** | Trusted Web Activity (TWA) / Capacitor evaluation, Asset Links, signing keys, AAB build |
| 9 | Google Play Store launch | **Deferred (Future Phase)** | Store listing assets, privacy disclosure, Play Console testing tracks, production rollout |

---

## Stage Details

### 1. Frontend Completion — **Complete (Phase 1)**
- [x] Mobile-first layout & centralised design tokens (`src/styles/tokens.css`) aligned with `DESIGN_SYSTEM.md`.
- [x] All four approved pages implemented:
  - `/` — Home / Our Products (Hero, trust benefits, vertical product cards, 6D framework, Connect Me)
  - `/consulting` & `/booking/success` — 3-step prototype booking flow with preserved form state and inline validation
  - `/courses` — Free Course (`17` lessons, `245` documented topics, `17` workbooks planned, `"Coming soon"` state)
  - `/about` — Dedicated About Me founder page accessible on desktop nav and mobile footer
- [x] Extracted and resized visual assets (`src/assets/`) and bundled `@fontsource-variable/inter`.
- [x] Multi-viewport Chrome DevTools QA across portrait, landscape, tablet, and desktop widths (`docs/QA_REPORT.md`).
- **Prototype boundaries preserved:** Availability, ₹999 checkout, and `BFB-DEMO-*` confirmation remain explicitly labelled as simulated prototype states until Stages 2–4 are approved and built.

### 2. Database Design — **Next (Phase 2)**
*Architecture specification ready in [docs/BACKEND_ARCHITECTURE.md](docs/BACKEND_ARCHITECTURE.md).*
- Identify which features genuinely require persistence (consultation availability, booking records, payment verification, founder admin overrides) vs. static/editorial content (`Home`, `About Me`, locked `Free Course`).
- Define PostgreSQL tables, relationships, `TIMESTAMPTZ` slot handling, and unique partial index to prevent double-booking.
- Finalise privacy notice and data retention rules before storing visitor PII.

### 3. Backend Implementation — **Planned (Phase 2)**
- Implement REST API endpoints with schema validation, atomic booking reservation, stale-hold expiry, and rate limiting.
- Implement founder-only admin authentication and endpoints for availability rules/blocked dates and booking status management.
- Integrate approved payment order verification (webhooks) and transactional email notifications (only when credentials/providers are approved).

### 4. Frontend / Backend Integration — **Planned (Phase 3)**
- Replace `src/services/bookingService.ts` mock availability/reference generation with live API calls.
- Add accessible loading skeletons, empty-day states, slot-conflict recovery, and network error handling on `/consulting` and `/booking/success`.
- Remove prototype/demo disclaimers only after live scheduling and payment flows are verified end to end.

### 5. Security and Testing — **Planned (Phase 3)**
- Verify strict server-side validation, CORS allowlisting, webhook HMAC verification, and zero PII leakage in URLs or browser storage.
- Run automated API integration tests, frontend end-to-end tests, and real-device Android Chrome testing (including native date picker and keyboard behaviour).

### 6. Production Web Deployment — **Planned (Phase 3)**
- Deploy frontend and backend over HTTPS with environment-separated staging and production configs.
- Verify custom domain DNS, TLS certificates, SPA fallback routing, and production health checks.

---

## Future Phases (Postponed — Do Not Implement Yet)

> [!IMPORTANT]
> Stages 7, 8, and 9 are **explicitly postponed** until Stages 1–6 (web app + database + backend) are complete and approved. No service workers, PWA manifests, offline caches, TWA/Capacitor wrappers, signing keys, or Play Store configurations are included in the current codebase.

### 7. Future PWA Implementation — **Future Phase**
- Add Web App Manifest (`manifest.webmanifest`) and maskable/adaptive icons.
- Add a carefully scoped Service Worker for app-shell caching and graceful offline fallback (never caching mutable booking/payment API responses).
- Audit Lighthouse PWA installability over HTTPS.

### 8. Future Android Packaging — **Future Phase**
- Evaluate **Trusted Web Activity (TWA)** (preferred for lightweight web-backed apps once PWA is live) vs. Capacitor if native device APIs become necessary.
- Configure Digital Asset Links (`/.well-known/assetlinks.json`), Android App Bundle (`.aab`) generation, and Play App Signing.

### 9. Google Play Store Launch — **Future Phase**
- Prepare Google Play Console listing, screenshots, data safety form (matching actual backend privacy/retention behaviour), and internal/closed testing tracks before public release.

---

## Architecture Readiness for Future Phases
While PWA and Android code are intentionally omitted now, the Phase 1 web architecture already keeps future migration friction low:
- Semantic client-side routes (`/`, `/consulting`, `/courses`, `/about`, `/booking/success`) with History API support.
- Relative, Vite-hashed asset paths and zero hardcoded localhost origins.
- Mobile-first `320px+` responsive layouts with `viewport-fit=cover` and `env(safe-area-inset-bottom)` safe-area handling.
- Strict separation between UI components (`src/components/`), domain state (`src/state/`), and service adapters (`src/services/`).
