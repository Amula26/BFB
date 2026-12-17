# Build From BASE — Quality Assurance & Viewport Testing Report

**Date:** 2026-12-09  
**Build Tooling:** `tsc -b --noEmit`, `vite build`, `vite preview` + Headless Google Chrome via Chrome DevTools Protocol (CDP)  
**Total Automated Viewport × Route Checks:** 48 (`12` viewports × `4` pages)

---

## 1. Tested Viewports

Every page (`/`, `/consulting`, `/courses`, `/about`) was loaded in headless Chrome and verified at all 12 tested widths (10 portrait/tablet/desktop + 2 phone landscape):

| Width × Height | Category | Horizontal Overflow | Broken Images | Header Overlap | Container Alignment | Result |
|---|---|---|---|---|---|---|
| `320 × 640` | Small Android | None (`scrollWidth: 320`) | 0 | None | `16px` left gutter | Pass |
| `360 × 800` | Standard Android | None (`scrollWidth: 360`) | 0 | None | `16px` left gutter | Pass |
| `375 × 812` | Compact phone | None (`scrollWidth: 375`) | 0 | None | `16px` left gutter | Pass |
| `390 × 844` | Modern phone | None (`scrollWidth: 390`) | 0 | None | `16px` left gutter | Pass |
| `412 × 915` | Large Android | None (`scrollWidth: 412`) | 0 | None | `16px` left gutter | Pass |
| `430 × 932` | Plus phone | None (`scrollWidth: 430`) | 0 | None | `16px` left gutter | Pass |
| `640 × 360` | Phone landscape | None (`scrollWidth: 625`) | 0 | None | `24px` left gutter | Pass |
| `800 × 360` | Wide phone landscape | None (`scrollWidth: 785`) | 0 | None | `24px` left gutter | Pass |
| `768 × 1024` | Tablet | None (`scrollWidth: 753`) | 0 | None | `24px` left gutter | Pass |
| `1024 × 768` | Small desktop | None (`scrollWidth: 1009`) | 0 | None | Centered `1024` | Pass |
| `1280 × 800` | Desktop | None (`scrollWidth: 1265`) | 0 | None | `73px` gutter (`1120px` max) | Pass |
| `1440 × 900` | Wide desktop | None (`scrollWidth: 1425`) | 0 | None | Centered `1120px` max | Pass |

- **Runtime / Console / Network Errors:** `0` across all 48 checks and interactive flows.
- **Mobile Bottom Navigation (`<= 767px`):** `4`-item navigation bar (`Our Products`, `Consulting`, `Free Course`, `About Me`) anchored cleanly at `bottom: 0` across `320px`–`767px` (`54px` touch target height per item, `73px` wide at `320px` and `83px` wide at `360px`, zero label overflow) with solid `#111113` background, `aria-current="page"` active state, and safe-area bottom padding (`env(safe-area-inset-bottom)`); switches cleanly to inline desktop navigation at `768px+`.
- **Header Social Links:** `42×42px`–`44×44px` on mobile, `38×38px` on desktop, opening YouTube and Instagram in new tabs with `rel="noopener noreferrer"`.

---

## 2. Interactive Flow Verification (`360×800` Mobile)

1. **Navigation & Dedicated About Me Access**
   - Clicking `About Me` in the footer navigates to `/about` (`<h1>About me</h1>`).
   - Clicking `Free Course` in the mobile bottom navigation navigates to `/courses` (`17` lessons, `4` metadata pills: `17 lessons`, `245 documented topics`, `17 practical workbooks planned`, `Free to explore`).
   - Clicking `Consulting` navigates to `/consulting`.
2. **Consulting 3-Step Demo Booking Flow**
   - **Step 1 (`Choose time`)**: `Continue to details →` is disabled initially; selecting tomorrow's mock date (`2026-12-10`) enables the 6 time slots; clicking `02:00 PM` marks it `Selected` (`aria-pressed="true"`) and enables continuation.
   - **Step 2 (`Details`)**: Submitting empty fields displays 3 accessible inline field alerts (`role="alert"`) adjacent to Name, Email, and Topic. Filling details (`Asha Kumar`, `asha@example.com`, `UX/UI design feedback`, Challenge, Goal), clicking `← Back`, and advancing again preserves both Step 1 (`2026-12-10`, `02:00 PM`) and Step 2 values.
   - **Step 3 (`Payment`)**: Attempting completion without checking the prototype disclaimer displays an accessible alert; checking the `48px`-target agreement label and clicking `Complete demo booking · ₹999` navigates to `/booking/success` displaying a `BFB-DEMO-*` reference and full summary.
   - **Reset**: Clicking `Book another session` clears booking state and returns to `/consulting` Step 1.

---

## 3. Issues Caught & Fixed During QA

1. **Main container width override**: `.main-content` previously had `width: 100%` after `.container`, overriding `min(1120px, calc(100% - gutter * 2))` and flushing content against the left viewport edge. Fixed in `src/styles/layout.css` and verified via `alignedWithHeader: true` across all 48 checks.
2. **Missing favicon 404**: Added `public/favicon.png` and `<link rel="icon" type="image/png" href="/favicon.png" />` in `index.html`, eliminating the `404` network error.
3. **Mobile typography proportion & Step 3 CTA order**: Adjusted mobile `h2` (`22px`) vs hero `h1` (`24px–25.6px` at `320–360px`) and placed the primary CTA above `← Back` on stacked mobile booking steps.

---

## 4. Known Limitations & Future Integration Requirements

- **Simulated booking only**: Availability dates, time slots, ₹999 demo pricing, and `BFB-DEMO-*` confirmation codes are client-side mock data in `src/services/bookingService.ts` and `src/data/consulting.ts`.
- **Course lessons locked**: All 17 lessons (245 topics) in `src/data/curriculum.ts` remain non-interactive `"Coming soon"` entries until lesson material and workbooks are authored.
- **Contrast note on `#E6122A` text links**: Canonical `#E6122A` on `#0F0F10` yields `~4.10:1` contrast (sufficient for large text, buttons with `#FFFFFF` text at `~4.7:1`, icons, and borders; slightly below WCAG AA `4.5:1` for normal-size inline text links such as the underlined email link). Preserved per `Agent_Guide.md` §3.2 (`color.highlight: #E6122A`).
- **Physical Android device testing**: Browser verification ran in headless Chrome mobile emulation (`320px–430px`); real-device Android Chrome testing (including virtual keyboard & native `<input type="date">` picker ergonomics) was not run in this environment.

---

## 5. Phase 3 Supabase Backend Integration Verification (2026-12-14)

- **Build & Typecheck**: `npm.cmd run typecheck` (`tsc -b --noEmit`) and `npm.cmd run build` (`vite build`) exited `0` after removing static `src/data/*` files and wiring `@supabase/supabase-js@2.49.4`.
- **Public CMS REST Verification (`sb_publishable_...` key)**: All 13 CMS tables returned HTTP `200` with exact seeded row counts (`site_settings: 1`, `navigation_items: 8`, `social_links: 2`, `hero_trust_benefits: 3`, `products: 3`, `work_process_stages: 6`, `consulting_topics: 6`, `booking_steps: 3`, `founder_profile: 1`, `founder_bio_paragraphs: 3`, `founder_social_profiles: 3`, `course_lessons: 17`, `course_topics: 245`).
- **Negative Security Verification (`anon`)**:
  - `POST /rest/v1/products` returned HTTP `401`.
  - `GET` requests on `consultation_bookings`, `consultation_settings`, `payment_transactions`, `admin_users`, and `webhook_events` all returned HTTP `401`.
- **Edge Functions Deployed (`verify_jwt: false`)**: `get-availability`, `create-booking`, `verify-payment`, `get-booking-confirmation`, and `payment-webhook` are `ACTIVE`; live `GET /functions/v1/get-availability` returned HTTP `200` (`One-to-one online session`, `₹999`, `demo_verified`, `10` IST dates).
- **Local Vite & Static Asset Check**: `http://localhost:5173/` and all 6 `/assets/*` images returned HTTP `200`.
- **Browser Subagent Note**: Interactive Chrome DevTools visual QA on this session was blocked because Chrome remote debugging (`chrome://inspect/#remote-debugging` / `DevToolsActivePort`) was not active; end-to-end visual verification should be re-run once Chrome remote debugging is enabled, and live `create-booking` / `verify-payment` submission was not triggered in production DB to avoid creating uncleaned test booking rows.

---

## 6. Storage, `media_assets` & Route-Scoped CMS Verification (2026-12-14)

- **Migrations Applied**: `0006_storage_and_media_assets` (`20261214130541`) and `0007_seed_media_assets_and_backfill_cms` (`20261214130812`) applied cleanly; `get_advisors` (`performance` & `security`) confirms `0` unindexed foreign keys across all new asset FKs.
- **Storage Buckets Created (`6/6`)**: `brand-assets`, `product-assets`, `founder-assets`, `course-assets`, `interface-assets` (`public: true`), and `documents` (`public: false`).
- **Storage Binary Upload Status**: **Verified Complete (`25 / 25` objects uploaded & serving HTTP `200`):**
  - `brand-assets` (`3`): `logos/bfb-logo.png`, `social-icons/youtube.svg`, `social-icons/instagram.svg`
  - `product-assets` (`3`): `build-from-base/app-icon.png` *(also linked as `favicon_asset_id`)*, `camera-app/app-icon.png`, `vethalam/app-icon.webp`
  - `founder-assets` (`1`): `portraits/founder-raji.png`
  - `interface-assets` (`18`): `hero/hero-phone.png` + `17` trust/process/nav/founder/lock SVGs (`image/svg+xml`)
  - Active CMS URLs (`site_settings`, `products`, `founder_profile`) and `ui_copy.mediaBaseMode = 'supabase_storage'` updated cleanly (`29/29` joined UI references checked with `0` remaining `localhost:5173/assets/...` dependencies). Local `public/assets/*` and `public/favicon.png` remain preserved on disk as requested backups.
- **Route-Scoped Relational Queries Verified**: `shell`, `products (3)` with `icon_asset`, `founder_profile` with `portrait_asset`, `course_workbooks (17)`, and `media_assets (25)` all verified live via `@supabase/supabase-js`.
- **Security & Auth Verification**:
  - `anon` `POST` on `media_assets`, `product_screenshots`, `course_workbooks`, `footer_links` returned HTTP `401`.
  - `admin-media-upload` (no token & forged token) -> HTTP `401`; `admin-cms` (no token) -> HTTP `401`; `get-workbook-url` (locked `workbook-lesson-01`) -> HTTP `403`; private `documents` public path -> HTTP `400`.
- **Typecheck & Build**: `tsc -b --noEmit` and `vite build` exited `0` (`dist/index.html` + bundled Inter fonts built in `1.66s`).

### Migration `0008` Auth, Centered 5-Item Desktop Nav & Open-Learning LMS Verification (2026-12-14)

- **Migration & Advisors**: Applied `0008_auth_lms_and_certificates_schema` (`auth_lms_and_certificates_schema`) to `qoizqgeidjzdnoqxmrvk`; Supabase `get_advisors` (`security` & `performance`) confirmed zero unindexed FKs and zero `multiple_permissive_policies` warnings across `learner_profiles`, `course_videos`, `learner_video_progress`, `course_certificates`, and `consultation_bookings`.
- **Edge Functions Deployed & Active**: `create-booking` (`v4`), `admin-cms` (`v4`), `get-workbook-url` (`v4`), `learner-dashboard` (`v1`), `issue-certificate` (`v1`).
- **Live Security, RLS & Route Checks (HTTP + REST + Edge Functions)**:
  - Vite routes (`/`, `/consulting`, `/courses`, `/about`, `/login`, `/verify`): all HTTP `200`.
  - Desktop `navigation_items`: `Our Products (1) -> Free Course (2) -> Consulting (3) -> About Me (4) -> Login (5)`; `mobile_bottom` (`home, consulting, courses, about`) untouched.
  - `create-booking`, `learner-dashboard`, `issue-certificate`, `admin-cms` without bearer JWT -> HTTP `401 UNAUTHORIZED`; `get-workbook-url` on locked workbook -> HTTP `403 WORKBOOK_LOCKED`.
  - Anonymous REST requests on `learner_profiles`, `learner_video_progress`, `course_certificates`, `consultation_bookings` -> all HTTP `401`; public `verify_certificate` RPC -> HTTP `200`.
- **Typecheck & Build (Post-Edit)**: `tsc -b --noEmit` and `vite build` exited `0` (`dist/index.html` + bundled Inter fonts built cleanly in `4.08s`).

### Migration `0011` User Lifecycle, Booking Management, Learning Controls & OTP Account Deletion (2026-12-15)

- **Migration & Advisors**: Applied `0011_user_lifecycle_booking_and_progress` (`user_lifecycle_booking_and_progress`) to `qoizqgeidjzdnoqxmrvk`; `get_advisors` (`security` & `performance`) confirmed zero unindexed foreign keys and zero permissive-policy warnings across `booking_events`, `learner_lesson_progress`, `learner_topic_progress`, and `account_deletion_requests`.
- **Edge Functions Deployed & Active**: `get-availability` (`v4`), `create-booking` (`v5`), `learner-dashboard` (`v3`), `issue-certificate` (`v2`), `manage-booking` (`v1`), `manage-progress` (`v1`), `manage-account` (`v1`).
- **Live Security, RLS & Route Checks**:
  - Vite routes (`/`, `/consulting`, `/courses`, `/about`, `/verify`): all HTTP `200`; `get-availability` HTTP `200` (`10` days); public `course_lessons` (`17`) & `course_topics` (`245`) readable anonymously.
  - Unauthenticated calls to `manage-booking`, `manage-progress`, `manage-account`, `learner-dashboard`, `create-booking`: all HTTP `401 UNAUTHORIZED`.
  - Anonymous REST requests to `booking_events`, `learner_lesson_progress`, `learner_topic_progress`, `account_deletion_requests`, `learner_profiles`, `consultation_bookings`: all HTTP `401`.
- **Transactional PostgreSQL Journey Assertions (Rolled Back Cleanly)**:
  - Verified concurrent double-booking block (`unique_violation`) during `private.reschedule_consultation_booking`, valid reschedule (`status = 'rescheduled'`, `reschedule_count = 1`), valid cancellation (`status = 'cancelled'`, `cancelled_by = 'user'`), `booking_events` audit entries, and `authenticated` cross-user RLS isolation across `learner_lesson_progress` & `consultation_bookings`.
- **Typecheck & Build**: `tsc -b --noEmit` and `vite build` exited `0` (`dist/index.html` + `471.69 kB` bundle built cleanly in `1.92s`).
