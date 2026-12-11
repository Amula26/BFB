import styles from './Footer.module.css';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.meta}>
          <small>© {year} Build From BASE</small>
          <small>Made with ❤️ in Tirunelveli, Tamilnadu.</small>
        </div>
      </div>
    </footer>
  );
}
