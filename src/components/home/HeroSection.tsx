import heroPhoneImage from '../../assets/hero-phone.png';
import { HERO_TRUST_BENEFITS, type TrustBenefit } from '../../data/products';
import styles from './HeroSection.module.css';

function TrustBenefitIcon({ id }: { id: TrustBenefit['id'] }) {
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
      <path d="M8 37V11M8 37h33" />
      <path d="m13 31 9-9 7 5 11-14" />
      <path d="M32 13h8v8" />
    </svg>
  );
}

export function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="hero-heading">
      <div className={styles.copy}>
        <h1 id="hero-heading" className={styles.headline}>
          I build apps.
          <br />
          I teach you to build
          <br />
          them — <span className={styles.highlightPill}>For free.</span>
        </h1>

        <div className={styles.trustList} aria-label="Learning platform benefits">
          {HERO_TRUST_BENEFITS.map((item, idx) => (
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
                  <TrustBenefitIcon id={item.id} />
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
          src={heroPhoneImage}
          alt="Build From BASE displayed on a smartphone"
          width={240}
          height={306}
          fetchPriority="high"
        />
      </div>
    </section>
  );
}
