import { Link } from 'react-router-dom';
import { useSiteShell } from '../../state/SiteContentContext';
import styles from './Footer.module.css';

export function Footer() {
  const { settings, footerLinks } = useSiteShell();
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.meta}>
          <small>
            © {year} {settings.footerCopyrightBrand}
          </small>
          <small>{settings.footerLocationText}</small>
          {footerLinks.length > 0 ? (
            <nav aria-label="Footer links" style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
              {footerLinks.map((item) =>
                item.isExternal ? (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'inherit', fontSize: 'inherit' }}
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link key={item.id} to={item.href} style={{ color: 'inherit', fontSize: 'inherit' }}>
                    {item.label}
                  </Link>
                )
              )}
            </nav>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
