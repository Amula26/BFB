import { Link, useLocation } from 'react-router-dom';
import { useSiteShell } from '../../state/SiteContentContext';
import { DesktopNav } from './DesktopNav';
import { SocialLinks } from './SocialLinks';
import styles from './Header.module.css';

export function Header() {
  const { pathname } = useLocation();
  const { settings } = useSiteShell();
  const isConsultingActive = pathname === '/consulting' || pathname === '/booking/success';

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Link className={styles.brand} to="/" aria-label={`${settings.brandName} home`}>
          <img
            className={styles.logo}
            src={settings.logoUrl}
            alt={settings.logoAlt}
            width={settings.logoAsset?.width ?? 104}
            height={settings.logoAsset?.height ?? 52}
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
