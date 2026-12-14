import { useSiteShell } from '../../state/SiteContentContext';
import { RemoteSvgIcon } from '../ui/RemoteSvgIcon';
import styles from './SocialLinks.module.css';

export function SocialLinks() {
  const { socialLinks, settings } = useSiteShell();
  const useStorage = settings.uiCopy.mediaBaseMode === 'supabase_storage';

  return (
    <div className={styles.socials} aria-label={`${settings.brandName} social pages`}>
      {socialLinks.map((item) => (
        <a
          key={item.id}
          className={[styles.link, item.id === 'youtube' ? styles.youtube : '']
            .filter(Boolean)
            .join(' ')}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.ariaLabel}
          title={item.label}
        >
          {item.id === 'youtube' ? (
            <RemoteSvgIcon
              asset={item.iconAsset}
              useStorage={useStorage}
              mode="mask"
              size={20}
              fallback={
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"
                  />
                </svg>
              }
            />
          ) : (
            <RemoteSvgIcon
              asset={item.iconAsset}
              useStorage={useStorage}
              mode="img"
              size={20}
              fallback={
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <defs>
                    <linearGradient
                      id="bfbInstagramGradient"
                      x1="2"
                      y1="22"
                      x2="22"
                      y2="2"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="#FFD776" />
                      <stop offset=".48" stopColor="#F56040" />
                      <stop offset="1" stopColor="#C13584" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="3"
                    y="3"
                    width="18"
                    height="18"
                    rx="5"
                    fill="none"
                    stroke="url(#bfbInstagramGradient)"
                    strokeWidth="2.2"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="4.1"
                    fill="none"
                    stroke="url(#bfbInstagramGradient)"
                    strokeWidth="2.2"
                  />
                  <circle cx="17.6" cy="6.7" r="1.25" fill="#F56040" />
                </svg>
              }
            />
          )}
        </a>
      ))}
    </div>
  );
}
