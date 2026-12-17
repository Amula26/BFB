# Build From BASE — Development Roadmap

**Strategic Direction:** *Build the product first. Integrate the services second. Make it installable later. Launch on Google Play last.*

This document tracks the 9-stage product engineering roadmap for **Build From BASE (BFB)**. Stages 1–4 (mobile-first frontend, PostgreSQL schema/RLS, Supabase Edge Functions, and live frontend-to-Supabase CMS + booking integration) are implemented on project `qoizqgeidjzdnoqxmrvk`. Stages 7–9 (PWA and Android packaging) remain deferred.

---

## Current Phase Overview

| Stage | Phase | Status | Scope Summary |
|---|---|---|---|
| 1 | Frontend completion | **Complete (Phase 1)** | Mobile-first React + TypeScript + Vite app, design tokens, all 4 pages |
| 2 | Database design | **Complete (Phase 2)** | PostgreSQL consulting + booking + CMS schema (`0001`–`0005`), RLS, `FORCE RLS`, least-privilege grants |
| 3 | Backend implementation | **Complete (Phase 2)** | 5 Supabase Edge Functions (`get-availability`, `create-booking`, `verify-payment`, `get-booking-confirmation`, `payment-webhook`) |
| 4 | Frontend/backend integration | **Complete (Phase 3)** | Removed static `src/data/*`; all UI copy, nav, curriculum, products, and availability/booking wired to Supabase |
| 5 | Security and testing | **In Progress (Phase 3)** | REST/RLS negative security verified; live browser DevTools QA pending Chrome remote-debugging check |
| 6 | Production web deployment | **Planned (Phase 3)** | Live Razorpay keys, `ALLOWED_ORIGINS`, HTTPS hosting, custom domain, production smoke test |
| 7 | Future PWA implementation | **Deferred (Future Phase)** | Web App Manifest, Service Worker, offline fallback, installability criteria |
| 8 | Future Android packaging | **Deferred (Future Phase)** | Trusted Web Activity (TWA) / Capacitor evaluation, Asset Links, signing keys, AAB build |
| 9 | Google Play Store launch | **Deferred (Future Phase)** | Store listing assets, privacy disclosure, Play Console testing tracks, production rollout |

---

## Stage Details

### 1. Frontend Completion — **Complete (Phase 1)**
- [x] Mobile-first layout & centralised design tokens (`src/styles/tokens.css`) aligned with `DESIGN_SYSTEM.md`.
- [x] All four approved pages implemented (`/`, `/consulting` + `/booking/success`, `/courses`, `/about`).
- [x] Extracted visual assets migrated to `public/assets/` and driven by database `image_url`/`logo_url` fields.

### 2. Database Design — **Complete (Phase 2)**
- [x] Applied `initial_consulting_schema`, `site_content_and_rpc_schema`, `fix_hero_trust_benefit_key_constraint`, `seed_site_content`, `seed_curriculum`, and `tighten_cms_table_privileges` to Supabase `qoizqgeidjzdnoqxmrvk`.
- [x] Added non-destructive fresh-install baseline under `supabase/fresh-setup/` for brand-new databases.
- [x] Enforced `RLS` + `FORCE ROW LEVEL SECURITY` on all 20 `public` tables, atomic slot locking (`reserve_consultation_slot` + `confirm_booking_payment`), and `service_role`-only transactional RPC wrappers.

### 3. Backend Implementation — **Complete (Phase 2)**
- [x] Deployed `get-availability`, `create-booking`, `verify-payment`, `get-booking-confirmation`, `payment-webhook`, `admin-media-upload`, `admin-cms`, `get-workbook-url`, `learner-dashboard`, `issue-certificate`, `manage-booking`, `manage-progress`, and `manage-account` Edge Functions (`verify_jwt: false` with internal JWT/admin verification).
- [x] Implemented IST (`Asia/Kolkata`) date-window availability, stale hold cleanup, rate-limit hashing, constant-time lookup-token verification, Supabase Storage CMS assets (`0006`–`0007`), Auth Email OTP + LMS/Certificates (`0008`), and full user booking reschedule/cancel/edit, lesson/topic progress tracking/reset, and Email-OTP-verified account deletion (`0011`).

### 4. Frontend / Backend Integration — **Complete (Phase 3)**
- [x] Added `src/lib/supabaseClient.ts`, `src/types/cms.ts`, `src/services/contentService.ts`, `src/services/lmsService.ts`, `src/state/AuthContext.tsx`, and `src/state/SiteContentContext.tsx`.
- [x] Replaced all static `src/data/*` content across Header, DesktopNav, MobileBottomNav, SocialLinks, Footer, HomePage, CoursesPage, AboutPage, ConsultingPage, BookingFlow, BookingSummary, and BookingSuccessPage with live Supabase queries and Edge Function calls.
- [x] Added centered 5-item desktop navigation (`Our Products -> Free Course -> Consulting -> About Me -> Login`), `/login` Email OTP & LMS account dashboard, Step 3 inline Email OTP verification during booking, and `/verify/:code` certificate lookup.
- [x] Preserved clear demo-payment disclosures (`demo_verified`) until live Razorpay credentials are configured.

### 5. Security and Testing — **In Progress (Phase 3)**
- [x] Audited and tightened live `table_privileges` (`anon` restricted to `SELECT` on CMS tables; zero `anon` access to consulting/admin/payment tables).
- [x] Verified `tsc -b --noEmit`, `vite build`, and live Data API + `get-availability` + negative `anon` security assertions against `qoizqgeidjzdnoqxmrvk`.
- [ ] Complete interactive visual QA in Chrome (`chrome://inspect/#remote-debugging`) and test live Razorpay checkout when keys are provisioned.

### 6. Production Web Deployment — **Planned (Phase 3)**
- Configure Edge Function secrets (`ALLOWED_ORIGINS`, `BOOKING_TOKEN_PEPPER`, `IP_HASH_PEPPER`, `PAYMENT_MODE`, `RAZORPAY_*`), admin `auth.users` allowlist row, and production HTTPS hosting.

---

## Future Phases (Postponed — Do Not Implement Yet)

> [!IMPORTANT]
> Stages 7, 8, and 9 are **explicitly postponed** until Stages 1–6 (web app + database + backend) are complete and approved. No service workers, PWA manifests, offline caches, TWA/Capacitor wrappers, signing keys, or Play Store configurations are included in the current codebase.
