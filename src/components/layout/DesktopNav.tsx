import { NavLink } from 'react-router-dom';
import { DESKTOP_NAV_ITEMS } from '../../data/navigation';
import styles from './DesktopNav.module.css';

interface DesktopNavProps {
  isConsultingActive: boolean;
}

export function DesktopNav({ isConsultingActive }: DesktopNavProps) {
  return (
    <nav className={styles.nav} aria-label="Main navigation">
      {DESKTOP_NAV_ITEMS.map((item) => {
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
