import { useState, type FormEvent } from 'react';
import { signInFounderWithPassword } from '../../services/lmsService';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import styles from '../../pages/AdminBookingsPage.module.css';

interface FounderLoginCardProps {
  title?: string;
}

export function FounderLoginCard({
  title = 'Founder Admin Sign-In',
}: FounderLoginCardProps) {
  const [identity, setIdentity] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    if (!identity.trim() || !password) {
      setErrorMsg('Enter both your admin name and password.');
      return;
    }
    setBusy(true);
    try {
      await signInFounderWithPassword(identity, password);
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={styles.guardPanel}
      style={{ maxWidth: '460px', marginInline: 'auto', textAlign: 'left' }}
    >
      <div className="eyebrow">Founder Access Only</div>
      <h1 className="page-title" style={{ fontSize: 'var(--text-h2)', marginBottom: '20px' }}>
        {title}
      </h1>

      <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'grid', gap: '14px' }} noValidate>
        <FormField id="founderLoginIdentity" label="Admin name">
          {(props) => (
            <input
              {...props}
              type="text"
              required
              autoComplete="username"
              placeholder="admin"
              value={identity}
              onChange={(e) => {
                setIdentity(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
            />
          )}
        </FormField>

        <FormField id="founderLoginPassword" label="Password">
          {(props) => (
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                {...props}
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Enter password"
                style={{ paddingRight: '52px' }}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                style={{
                  position: 'absolute',
                  right: '4px',
                  width: '44px',
                  height: '44px',
                  display: 'grid',
                  placeItems: 'center',
                  background: 'transparent',
                  border: 0,
                  color: 'var(--color-muted)',
                  borderRadius: 'var(--radius-sm)',
                }}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M1 1l22 22" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          )}
        </FormField>

        {errorMsg ? (
          <p className={styles.errorMsg} role="alert" style={{ margin: 0 }}>
            {errorMsg}
          </p>
        ) : null}

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
          </Button>
        </div>
      </form>
    </div>
  );
}
