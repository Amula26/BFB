import { useSiteShell } from '../../state/SiteContentContext';
import type { TrustBenefit, TrustBenefitKey } from '../../types/cms';
import { RemoteSvgIcon } from '../ui/RemoteSvgIcon';
import styles from './HeroSection.module.css';

function TrustBenefitIcon({ id }: { id: TrustBenefitKey }) {
  if (id === 'free') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M5 10c8-4 14-3 19 2v27c-5-5-11-6-19-2zM43 10c-8-4-14-3-19 2v27c5-5 11-6 19-2z" />
      </svg>
    );
  }

  if (id === 'no-login') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="14" r="8" />
        <path d="M9 41c0-9 6-15 15-15s15 6 15 15z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="14" rx="12" ry="4.5" />
      <path d="M12 14v20c0 2.5 5.4 4.5 12 4.5s12-2 12-4.5V14" />
      <path d="M12 21c0 2.5 5.4 4.5 12 4.5s12-2 12-4.5" />
      <path d="M12 28c0 2.5 5.4 4.5 12 4.5s12-2 12-4.5" />
      <path d="M13 40 35 8" />
    </svg>
  );
}

interface HeroSectionProps {
  trustBenefits: TrustBenefit[];
}

export function HeroSection({ trustBenefits }: HeroSectionProps) {
  const { settings } = useSiteShell();
  const useStorage = settings.uiCopy.mediaBaseMode === 'supabase_storage';

  return (
    <section className={styles.hero} aria-labelledby="hero-heading">
      <div className={styles.copy}>
        <h1 id="hero-heading" className={styles.headline}>
          {settings.heroHeadlineLine1}
          <br />
          {settings.heroHeadlineLine2}
          <br />
          {settings.heroHeadlineLine3Prefix}{' '}
          <span className={styles.highlightPill}>{settings.heroHighlightPill}</span>
        </h1>

        <div className={styles.trustList} aria-label="Learning platform benefits">
          {trustBenefits.map((item, idx) => (
            <div key={item.id} style={{ display: 'contents' }}>
              {idx > 0 ? (
                <span
                  className={[styles.divider, idx === 2 ? styles.dividerSecond : '']
                    .filter(Boolean)
                    .join(' ')}
                  aria-hidden="true"
                />
              ) : null}
              <div className={styles.trustItem}>
                <span className={styles.trustIcon} aria-hidden="true">
                  <RemoteSvgIcon
                    asset={item.iconAsset}
                    useStorage={useStorage}
                    size={24}
                    color="var(--color-brand)"
                    fallback={<TrustBenefitIcon id={item.id} />}
                  />
                </span>
                <strong className={styles.trustLabel}>
                  {item.lines[0]}
                  <br />
                  {item.lines[1]}
                </strong>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.visual}>
        <img
          className={styles.heroImage}
          src={settings.heroImageUrl}
          alt={settings.heroImageAlt}
          width={settings.heroImageAsset?.width ?? 240}
          height={settings.heroImageAsset?.height ?? 306}
          fetchPriority="high"
        />
      </div>
    </section>
  );
}
