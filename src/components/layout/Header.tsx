import { Link, useLocation } from 'react-router-dom';
import bfbLogo from '../../assets/bfb-logo.png';
import { DesktopNav } from './DesktopNav';
import { SocialLinks } from './SocialLinks';
import styles from './Header.module.css';

export function Header() {
  const { pathname } = useLocation();
  const isConsultingActive = pathname === '/consulting' || pathname === '/booking/success';

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/" aria-label="Build From BASE home">
          <img
            className={styles.logo}
            src={bfbLogo}
            alt="Build From BASE"
            width={104}
            height={52}
          />
        </Link>

        <DesktopNav isConsultingActive={isConsultingActive} />

        <div className={styles.socialsWrap}>
          <SocialLinks />
        </div>
      </div>
    </header>
  );
}
