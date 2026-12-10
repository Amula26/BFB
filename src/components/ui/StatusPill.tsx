import styles from './StatusPill.module.css';

interface StatusPillProps {
  label: string;
  tone?: 'brand' | 'amber' | 'success';
  className?: string;
}

export function StatusPill({ label, tone = 'brand', className = '' }: StatusPillProps) {
  const toneClass = tone === 'brand' ? '' : styles[tone];
  return (
    <span className={[styles.pill, toneClass, className].filter(Boolean).join(' ')}>
      <span className={styles.dot} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
