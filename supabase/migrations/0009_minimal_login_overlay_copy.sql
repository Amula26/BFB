-- Refine login modal copy to minimalistic, plain UX copy and configure 2-resend limit support
UPDATE public.site_settings
SET ui_copy = COALESCE(ui_copy, '{}'::jsonb) || jsonb_build_object(
  'loginTitle', 'Login',
  'loginLead', 'Enter your email to get a one-time code.',
  'loginEmailLabel', 'Email',
  'loginEmailPlaceholder', 'you@example.com',
  'loginSendOtpBtn', 'Login',
  'loginSendingOtpBtn', 'Sending code...',
  'loginOtpTitle', 'Enter code',
  'loginOtpLabel', '6-digit code',
  'loginOtpPlaceholder', 'Enter 6-digit code',
  'loginVerifyOtpBtn', 'Verify & login',
  'loginVerifyingOtpBtn', 'Verifying...',
  'loginResendOtpBtn', 'Resend code',
  'loginOtpSentPrefix', 'We sent a 6-digit code to',
  'loginResendLimitText', 'Resend limit reached. Check spam or try again shortly.',
  'loginMaxResends', 2,
  'accountTitle', 'Account'
)
WHERE id = 1;
