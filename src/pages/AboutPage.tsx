import founderPortrait from '../assets/founder-raji.png';
import { FOUNDER_CONTENT, FOUNDER_PROFILES, type FounderSocialProfile } from '../data/about';
import styles from './AboutPage.module.css';

function FounderSocialIcon({ id }: { id: FounderSocialProfile['id'] }) {
  if (id === 'portfolio') {
    return (
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
      </svg>
    );
  }

  if (id === 'linkedin') {
    return (
      <svg viewBox="0 0 24 24">
        <path d="M5 8.5V19M5 5.2v.1M10 19v-6.1c0-2 1.1-3.2 2.9-3.2s2.8 1.2 2.8 3.2V19M10 10v9" />
        <circle cx="5" cy="5" r="1.4" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.7" cy="6.6" r="1" />
    </svg>
  );
}

export function AboutPage() {
  return (
    <div className="page">
      <section className={styles.section} aria-labelledby="about-heading">
        <div className={styles.header}>
          <h1 id="about-heading" className="page-title">
            {FOUNDER_CONTENT.heading}
          </h1>
        </div>

        <div className={styles.intro}>
          <div className={styles.statement}>
            <blockquote className={styles.quote}>{FOUNDER_CONTENT.statement}</blockquote>
            <p className={styles.byline}>
              <span className={styles.role}>{FOUNDER_CONTENT.roleLabel}</span>
              <span aria-hidden="true">—</span>
              <strong>{FOUNDER_CONTENT.name}</strong>
            </p>
          </div>

          <img
            className={styles.portrait}
            src={founderPortrait}
            alt={FOUNDER_CONTENT.portraitAlt}
            width={252}
            height={252}
          />
        </div>

        <div className={styles.bio}>
          {FOUNDER_CONTENT.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>

        <nav className={styles.socials} aria-label="Raji Amula profiles">
          {FOUNDER_PROFILES.map((profile) => (
            <a
              key={profile.id}
              className={[styles.socialCard, styles[profile.id]].join(' ')}
              href={profile.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={profile.ariaLabel}
            >
              <span className={styles.socialIcon} aria-hidden="true">
                <FounderSocialIcon id={profile.id} />
              </span>
              <span className={styles.socialText}>
                <strong>{profile.title}</strong>
                <small>{profile.subtitle}</small>
              </span>
              <span className={styles.socialArrow} aria-hidden="true">
                ↗
              </span>
            </a>
          ))}
        </nav>
      </section>
    </div>
  );
}
