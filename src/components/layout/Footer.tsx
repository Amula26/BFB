import { NavLink } from 'react-router-dom';
import styles from './Footer.module.css';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <nav className={styles.links} aria-label="Footer navigation">
          <NavLink to="/about" className={styles.aboutLink}>
            <span>About Me</span>
            <span aria-hidden="true">→</span>
          </NavLink>
        </nav>

        <div className={styles.meta}>
          <small>© {year} Build From BASE</small>
          <small>Made with ❤️ in Tirunelveli, Tamilnadu.</small>
        </div>
      </div>
    </footer>
  );
}
