import { useEffect, useId, useState, type ClipboardEvent, type FormEvent } from 'react';
import { useAuth } from '../../state/AuthContext';
import { useSiteShell } from '../../state/SiteContentContext';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import styles from './EmailOtpForm.module.css';

interface EmailOtpFormProps {
  initialEmail?: string;
  lockEmail?: boolean;
  heading?: string;
  lead?: string;
  submitAsDiv?: boolean;
  inlineSurface?: boolean;
  shouldCreateUser?: boolean;
  sendLabel?: string;
  verifyLabel?: string;
  onStepChange?: (step: 'email' | 'code') => void;
  onVerified?: (email: string) => void | Promise<void>;
}

const RESEND_COOLDOWN_SECONDS = 60;

function extractSixDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

export function EmailOtpForm({
  initialEmail = '',
  lockEmail = false,
  heading,
  lead,
  submitAsDiv = false,
  inlineSurface = false,
  shouldCreateUser = false,
  sendLabel,
  verifyLabel,
  onStepChange,
  onVerified,
}: EmailOtpFormProps) {
  const uid = useId();
  const { settings } = useSiteShell();
  const { requestOtp, verifyOtpCode } = useAuth();
  const copy = settings.uiCopy;
  const maxResends = typeof copy.loginMaxResends === 'number' ? copy.loginMaxResends : 2;

  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resendCount, setResendCount] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [resentNote, setResentNote] = useState<string | null>(null);
  const [verifiedNote, setVerifiedNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const trimmedEmail = email.trim().toLowerCase();
  const resendsRemaining = Math.max(0, maxResends - resendCount);
  const cleanedCode = extractSixDigits(otpCode);

  const handleSendInitialOtp = async (event?: FormEvent) => {
    event?.preventDefault();
    if (sending || verifying) return;
    setError(null);
    setResentNote(null);
    setVerifiedNote(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSending(true);
    try {
      await requestOtp(trimmedEmail, { shouldCreateUser });
      setOtpSent(true);
      setResendCount(0);
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      setOtpCode('');
      onStepChange?.('code');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSending(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendsRemaining <= 0 || cooldownSeconds > 0 || sending || verifying) return;
    setError(null);
    setResentNote(null);
    setSending(true);
    try {
      await requestOtp(trimmedEmail, { shouldCreateUser });
      setResendCount((prev) => prev + 1);
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      setOtpCode('');
      setResentNote('A fresh 6-digit verification code has been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend code right now.');
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async (event?: FormEvent) => {
    event?.preventDefault();
    if (verifying || sending) return;
    setError(null);

    if (cleanedCode.length !== 6) {
      setError('Enter all 6 numeric digits from your verification email.');
      return;
    }

    setVerifying(true);
    try {
      await verifyOtpCode(trimmedEmail, cleanedCode);
      setVerifiedNote('Email verified.');
      await onVerified?.(trimmedEmail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired code. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleCodePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData('text');
    const digits = extractSixDigits(pasted);
    if (digits.length > 0) {
      event.preventDefault();
      setOtpCode(digits);
      if (error) setError(null);
    }
  };

  const handleChangeEmail = () => {
    if (lockEmail || sending || verifying) return;
    setOtpSent(false);
    setOtpCode('');
    setResendCount(0);
    setCooldownSeconds(0);
    setResentNote(null);
    setVerifiedNote(null);
    setError(null);
    onStepChange?.('email');
  };

  const wrapperClass = inlineSurface ? styles.inlineCard : styles.card;

  const content = (
    <div className={wrapperClass}>
      {heading ? <h3 className={styles.heading}>{heading}</h3> : null}
      {lead && !otpSent ? <p className={styles.lead}>{lead}</p> : null}

      {!otpSent ? (
        <>
          <FormField id={`${uid}-email`} label="Email address">
            {(props) => (
              <input
                {...props}
                type="email"
                autoComplete="email"
                placeholder={copy.loginEmailPlaceholder || 'you@example.com'}
                value={email}
                readOnly={lockEmail}
                disabled={sending}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
              />
            )}
          </FormField>

          {error ? (
            <div className={styles.errorBox} role="alert">
              {error}
            </div>
          ) : null}

          <Button
            variant="primary"
            fullWidth
            type={submitAsDiv ? 'button' : 'submit'}
            disabled={sending || !trimmedEmail}
            onClick={submitAsDiv ? () => void handleSendInitialOtp() : undefined}
          >
            {sending
              ? copy.loginSendingOtpBtn || 'Sending code...'
              : sendLabel || 'Send 6-digit code'}
          </Button>
        </>
      ) : (
        <>
          <div className={styles.sentCard}>
            <div className={styles.sentMeta}>
              <span className={styles.sentLabel}>
                {copy.loginOtpSentPrefix || 'We sent a 6-digit verification code to'}
              </span>
              <span className={styles.sentEmail}>{trimmedEmail}</span>
            </div>
            {!lockEmail ? (
              <button
                type="button"
                className={styles.editEmailBtn}
                disabled={sending || verifying}
                onClick={handleChangeEmail}
              >
                Change
              </button>
            ) : null}
          </div>

          <FormField
            id={`${uid}-code`}
            label="6-digit verification code"
            helpText="Copy and paste the 6-digit numeric code from your email."
          >
            {(props) => (
              <input
                {...props}
                className={`${props.className} ${styles.codeInput}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                placeholder="123456"
                value={cleanedCode}
                disabled={verifying}
                onPaste={handleCodePaste}
                onChange={(e) => {
                  setOtpCode(extractSixDigits(e.target.value));
                  if (error) setError(null);
                }}
              />
            )}
          </FormField>

          {resentNote ? (
            <p className={styles.statusNote} role="status">
              {resentNote}
            </p>
          ) : null}

          {verifiedNote ? (
            <p className={styles.statusNote} role="status">
              {verifiedNote}
            </p>
          ) : null}

          {error ? (
            <div className={styles.errorBox} role="alert">
              {error}
            </div>
          ) : null}

          <Button
            variant="primary"
            fullWidth
            type={submitAsDiv ? 'button' : 'submit'}
            disabled={verifying || sending || cleanedCode.length !== 6}
            onClick={submitAsDiv ? () => void handleVerifyOtp() : undefined}
          >
            {verifying
              ? copy.loginVerifyingOtpBtn || 'Verifying...'
              : verifyLabel || 'Verify 6-digit code'}
          </Button>

          <div className={styles.resendRow}>
            {resendsRemaining > 0 ? (
              <>
                <span>Didn&apos;t receive the code?</span>
                <button
                  type="button"
                  className={styles.textBtn}
                  disabled={sending || verifying || cooldownSeconds > 0}
                  onClick={() => void handleResendOtp()}
                >
                  {sending
                    ? copy.loginSendingOtpBtn || 'Sending code...'
                    : cooldownSeconds > 0
                      ? `Resend in ${cooldownSeconds}s`
                      : copy.loginResendOtpBtn || 'Resend code'}
                </button>
                <span className={styles.resendCount}>({resendsRemaining} left)</span>
              </>
            ) : (
              <span>
                {copy.loginResendLimitText ||
                  'Resend limit reached (2/2). Check your spam folder or try again in a few minutes.'}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );

  if (submitAsDiv) {
    return content;
  }

  return (
    <form
      onSubmit={(e) => {
        if (!otpSent) {
          void handleSendInitialOtp(e);
        } else {
          void handleVerifyOtp(e);
        }
      }}
      noValidate
    >
      {content}
    </form>
  );
}
