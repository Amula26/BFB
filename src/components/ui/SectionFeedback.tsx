import { Button } from './Button';

interface SectionFeedbackProps {
  mode: 'loading' | 'error' | 'empty';
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function SectionFeedback({
  mode,
  message,
  retryLabel,
  onRetry,
}: SectionFeedbackProps) {
  return (
    <div
      style={{
        padding: '28px 20px',
        margin: '16px 0',
        borderRadius: '14px',
        border: '1px solid var(--color-line, #303030)',
        backgroundColor: 'var(--color-panel, #171719)',
        textAlign: 'center',
      }}
      role={mode === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <p
        style={{
          margin: onRetry ? '0 0 14px' : '0',
          color: 'var(--color-muted, #AAAAAA)',
          fontSize: '14px',
        }}
      >
        {message}
      </p>
      {mode === 'error' && onRetry && retryLabel ? (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
