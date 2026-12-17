import { NavLink, useLocation } from 'react-router-dom';
import { useSiteShell } from '../../state/SiteContentContext';
import type { NavKey } from '../../types/cms';
import { RemoteSvgIcon } from '../ui/RemoteSvgIcon';
import styles from './MobileBottomNav.module.css';

function BottomNavIcon({ id }: { id: NavKey }) {
  if (id === 'home') {
    return (
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </svg>
    );
  }

  if (id === 'consulting') {
    return (
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 5.5h16v11H4z" />
        <path d="M8 20h8M12 16.5V20M8 9h8M8 12.5h5" />
      </svg>
    );
  }

  if (id === 'courses') {
    return (
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6.5C7 5 9.8 5.2 12 7v11.5c-2.2-1.8-5-2-8-0.5z" />
        <path d="M20 6.5C17 5 14.2 5.2 12 7v11.5c2.2-1.8 5-2 8-0.5z" />
      </svg>
    );
  }

  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20c.8-3.5 3.3-5.3 7.5-5.3s6.7 1.8 7.5 5.3" />
    </svg>
  );
}

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { mobileNav, settings } = useSiteShell();
  if (pathname.startsWith('/admin')) {
    return null;
  }
  const useStorage = settings.uiCopy.mediaBaseMode === 'supabase_storage';
  const isConsultingActive = pathname === '/consulting' || pathname === '/booking/success';

  return (
    <nav className={styles.bottomNav} aria-label="Mobile navigation">
      {mobileNav.map((item) => {
        if (item.id === 'consulting') {
          return (
            <NavLink
              key={item.id}
              to={item.to}
              className={({ isActive }) =>
                [styles.item, isActive || isConsultingActive ? styles.active : '']
                  .filter(Boolean)
                  .join(' ')
              }
              aria-current={isConsultingActive ? 'page' : undefined}
            >
              {({ isActive }) => (
                <>
                  <RemoteSvgIcon
                    asset={item.iconAsset}
                    useStorage={useStorage}
                    size={20}
                    color={isActive || isConsultingActive ? 'var(--color-brand)' : 'currentColor'}
                    fallback={<BottomNavIcon id={item.id} />}
                  />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        }

        return (
          <NavLink
            key={item.id}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              [styles.item, isActive ? styles.active : ''].filter(Boolean).join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <RemoteSvgIcon
                  asset={item.iconAsset}
                  useStorage={useStorage}
                  size={20}
                  color={isActive ? 'var(--color-brand)' : 'currentColor'}
                  fallback={<BottomNavIcon id={item.id} />}
                />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
