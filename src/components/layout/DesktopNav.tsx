import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../state/AuthContext';
import { useSiteShell } from '../../state/SiteContentContext';
import styles from './DesktopNav.module.css';

interface DesktopNavProps {
  isConsultingActive: boolean;
}

export function DesktopNav({ isConsultingActive }: DesktopNavProps) {
  const { pathname } = useLocation();
  const { desktopNav } = useSiteShell();
  const { isAuthenticated, dashboard, loginModalOpen, openLoginModal } = useAuth();
  const unreadCount = dashboard?.unreadNotificationCount ?? 0;

  return (
    <nav className={styles.nav} aria-label="Main navigation">
      {desktopNav.map((item) => {
        if (item.id === 'login') {
          const onCourseLanding = pathname === '/courses' || pathname.startsWith('/courses/');
          if (!isAuthenticated && onCourseLanding) {
            return null;
          }

          return (
            <button
              key={item.id}
              type="button"
              className={[styles.link, styles.actionLink, loginModalOpen ? styles.active : '']
                .filter(Boolean)
                .join(' ')}
              aria-haspopup="dialog"
              aria-expanded={loginModalOpen}
              onClick={() => openLoginModal()}
            >
              Profile
              {isAuthenticated && unreadCount > 0 ? (
                <span
                  aria-label={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
                  style={{
                    marginLeft: '6px',
                    display: 'inline-grid',
                    placeItems: 'center',
                    minWidth: '18px',
                    height: '18px',
                    padding: '0 5px',
                    borderRadius: '999px',
                    background: 'var(--color-amber)',
                    color: '#111112',
                    fontSize: '11px',
                    fontWeight: 800,
                    lineHeight: 1,
                  }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </button>
          );
        }

        if (item.id === 'consulting') {
          return (
            <NavLink
              key={item.id}
              to={item.to}
              className={({ isActive }) =>
                [styles.link, isActive || isConsultingActive ? styles.active : '']
                  .filter(Boolean)
                  .join(' ')
              }
              aria-current={isConsultingActive ? 'page' : undefined}
            >
              {item.label}
            </NavLink>
          );
        }

        return (
          <NavLink
            key={item.id}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              [styles.link, isActive ? styles.active : ''].filter(Boolean).join(' ')
            }
          >
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}
