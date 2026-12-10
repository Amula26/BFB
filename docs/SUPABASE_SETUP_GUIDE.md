# Supabase Account & Project Setup Checklist (For Future Phase 2 Integration)

Do not perform these steps until you are ready to provision your Supabase account and approve Phase 2 implementation.

---

## 1. Account & Project Creation (Required From You)

1. **Create a Supabase account** at [https://supabase.com](https://supabase.com) (GitHub SSO or email).
2. **Create a new Organisation & Project**:
   - **Project Name:** `build-from-base`
   - **Database Password:** Generate a strong random password and store it in a password manager (never commit it).
   - **Region:** Choose **Mumbai (`ap-south-1`)** for lowest latency to Indian visitors.
   - **Plan:** Free tier (`$0/month`).
3. **Collect Project Identifiers** (from **Project Settings → API / General**):
   - **Project Reference ID** (`<project-ref>`)
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **Publishable key** (safe for frontend `VITE_SUPABASE_PUBLISHABLE_KEY`)
   - **Secret / `service_role` key** (server-only — **never** place in `.env.local` or `VITE_*` variables)
   - **Transaction Pooler Connection String** (from **Connect → Connection String → Transaction pooler**, port `6543`)

---

## 2. Authentication Lockdown & Founder Admin Setup

1. In **Authentication → Sign In / Providers**:
   - Keep **Email** provider enabled.
   - Disable **Allow new users to sign up** (`Enable sign-ups = OFF`) so public visitors cannot register accounts.
2. Create your single founder user in **Authentication → Users → Add user**, and enable MFA on your Supabase dashboard account.
3. After pushing the SQL migration, copy your founder user's UUID and insert it once in the **Supabase SQL Editor**:
   ```sql
   insert into public.admin_users (user_id, role, is_active)
   values ('YOUR-FOUNDER-AUTH-USER-UUID', 'founder', true)
   on conflict (user_id) do update
   set is_active = true;
   ```

---

## 3. CLI Setup, Migration & Security Advisor Check

1. When ready to deploy Phase 2, link your project and initialise CLI config (adapt [supabase/config.example.toml](../supabase/config.example.toml) into `supabase/config.toml` after `supabase init`):
   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```
2. Run Supabase database advisors immediately after pushing the migration:
   ```bash
   supabase db advisors
   ```
   Confirm zero security or performance warnings on RLS, functions, or indexes.

---

## 4. Edge Function Secrets

> [!IMPORTANT]
> In Supabase Cloud, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_DB_URL` are **automatically injected** by the Edge Runtime. Custom secrets passed to `supabase secrets set` must **not** start with `SUPABASE_`.

Set custom secrets via CLI (using long random 64-char hex strings for peppers):

```bash
supabase secrets set \
  ALLOWED_ORIGINS="http://localhost:5173,https://your-production-domain.com" \
  BOOKING_TOKEN_PEPPER="REPLACE_WITH_64_CHAR_RANDOM_HEX" \
  IP_HASH_PEPPER="REPLACE_WITH_64_CHAR_RANDOM_HEX" \
  PAYMENT_MODE="demo_verified"
```

When enabling live payments & emails in Phase 3, add:

```bash
supabase secrets set \
  PAYMENT_MODE="razorpay" \
  RAZORPAY_KEY_ID="rzp_live_OR_test_KEY" \
  RAZORPAY_KEY_SECRET="REPLACE_WITH_RAZORPAY_SECRET" \
  RAZORPAY_WEBHOOK_SECRET="REPLACE_WITH_RAZORPAY_WEBHOOK_SECRET" \
  RESEND_API_KEY="REPLACE_WITH_RESEND_API_KEY" \
  BOOKING_FROM_EMAIL="Build From BASE <bookings@buildfrombase.com>" \
  FOUNDER_NOTIFICATION_EMAIL="founder@buildfrombase.com"
```

For local Edge Function testing, copy [supabase/.env.example](../supabase/.env.example) to `supabase/.env.local` (git-ignored).

---

## 5. Frontend Environment Variables (`.env.local`)

Copy [.env.example](../.env.example) to `.env.local` (git-ignored) and populate **only public values**:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
VITE_ENABLE_LIVE_BOOKING=false
```

---

## 6. External Accounts Needed Only for Live Payments & Email (Phase 3)

- **Razorpay account** (India KYC + webhook pointing to `https://<project-ref>.supabase.co/functions/v1/payment-webhook` subscribed to `payment.captured` and `payment.failed`).
- **Resend account** (domain DNS verification for `buildfrombase.com` SPF/DKIM).
