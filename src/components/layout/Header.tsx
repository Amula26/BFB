import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../state/AuthContext';
import { useSiteShell } from '../../state/SiteContentContext';
import { DesktopNav } from './DesktopNav';
import { SocialLinks } from './SocialLinks';
import styles from './Header.module.css';

export function Header() {
  const { pathname } = useLocation();
  const { settings } = useSiteShell();
  const { isAuthenticated, dashboard, loginModalOpen, openLoginModal } = useAuth();
  const unreadCount = dashboard?.unreadNotificationCount ?? 0;
  const isAdminRoute = pathname.startsWith('/admin');
  const isConsultingActive = pathname === '/consulting' || pathname === '/booking/success';
  const onCourseLanding = pathname === '/courses' || pathname.startsWith('/courses/');
  const showMobileProfile = !isAdminRoute && (isAuthenticated || !onCourseLanding);

  return (
    <header className={styles.topbar}>
      <div className={styles.inner}>
        <Link
          className={styles.brand}
          to={isAdminRoute ? '/admin' : '/'}
          aria-label={isAdminRoute ? `${settings.brandName} admin` : `${settings.brandName} home`}
        >
          <img
            className={styles.logo}
            src={settings.logoUrl}
            alt={settings.logoAlt}
            width={settings.logoAsset?.width ?? 104}
            height={settings.logoAsset?.height ?? 52}
          />
        </Link>

        {!isAdminRoute ? (
          <>
            <DesktopNav isConsultingActive={isConsultingActive} />

            <div className={styles.rightCluster}>
              {showMobileProfile ? (
                <button
                  type="button"
                  className={`${styles.mobileProfileBtn} ${
                    loginModalOpen ? styles.mobileProfileBtnActive : ''
                  }`}
                  aria-haspopup="dialog"
                  aria-expanded={loginModalOpen}
                  aria-label="Open Profile"
                  onClick={() => openLoginModal()}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4.5 20.5c1-3.8 3.6-5.7 7.5-5.7s6.5 1.9 7.5 5.7" />
                  </svg>
                  <span>Profile</span>
                  {isAuthenticated && unreadCount > 0 ? (
                    <span
                      aria-label={`${unreadCount} unread`}
                      style={{
                        minWidth: '16px',
                        height: '16px',
                        padding: '0 4px',
                        borderRadius: '999px',
                        background: 'var(--color-amber)',
                        color: '#111112',
                        fontSize: '10px',
                        fontWeight: 800,
                        display: 'inline-grid',
                        placeItems: 'center',
                        lineHeight: 1,
                      }}
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : isAuthenticated ? (
                    <span className={styles.profileOnlineDot} aria-hidden="true" />
                  ) : null}
                </button>
              ) : null}

              <div className={styles.socialsWrap}>
                <SocialLinks />
              </div>
            </div>
          </>
        ) : null}
      </div>
    </header>
  );
}
