-- Refine login overlay UX copy and Step 2 code verification copy
UPDATE public.site_settings
SET ui_copy = COALESCE(ui_copy, '{}'::jsonb) || jsonb_build_object(
  'loginTitle', 'Login to track your learning process',
  'loginEmailLabel', 'Enter your email ID',
  'loginEmailPlaceholder', 'you@example.com',
  'loginSendOtpBtn', 'Send login code',
  'loginSendingOtpBtn', 'Sending code...',
  'loginOtpTitle', 'Check your email',
  'loginOtpSentPrefix', 'We sent a 6-digit verification code to',
  'loginOtpLabel', 'Enter verification code',
  'loginOtpPlaceholder', 'Enter 6-digit code',
  'loginVerifyOtpBtn', 'Verify & login',
  'loginVerifyingOtpBtn', 'Verifying...',
  'loginResendOtpBtn', 'Resend code',
  'loginResendLimitText', 'Resend limit reached (2/2). Check your spam folder or try again in a few minutes.',
  'loginMaxResends', 2
)
WHERE id = 1;
