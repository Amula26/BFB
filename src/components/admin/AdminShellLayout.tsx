import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { AdminSectionTab } from '../../pages/AdminBookingsPage';
import type { BookingNotificationItem } from '../../services/adminBookingService';
import { useSiteShell } from '../../state/SiteContentContext';
import { Button } from '../ui/Button';
import styles from './AdminShellLayout.module.css';

export interface AdminWarningAlert {
  id: string;
  severity: 'danger' | 'warning' | 'success';
  title: string;
  detail: string;
  targetTab: AdminSectionTab;
}

export interface AdminToastMessage {
  tone: 'success' | 'warning' | 'danger';
  text: string;
}

interface AdminShellLayoutProps {
  activeTab: AdminSectionTab;
  onSelectTab: (tab: AdminSectionTab) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  onRefresh: () => void;
  onSignOut: () => Promise<void>;
  founderEmail: string | null;
  bookingsAlertCount: number;
  coursesAlertCount: number;
  alerts: AdminWarningAlert[];
  notifications?: BookingNotificationItem[];
  unreadNotificationCount?: number;
  onJumpToAlert?: (alert: AdminWarningAlert) => void;
  onClickNotification?: (notification: BookingNotificationItem) => void;
  onMarkAllNotificationsRead?: () => void;
  toast?: AdminToastMessage | null;
  onDismissToast?: () => void;
  children: ReactNode;
}

function SidebarIcon({ id }: { id: AdminSectionTab }) {
  if (id === 'overview') {
    return (
      <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
      </svg>
    );
  }
  if (id === 'bookings') {
    return (
      <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17" />
      </svg>
    );
  }
  if (id === 'availability') {
    return (
      <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5v4.8l3 1.8" />
      </svg>
    );
  }
  if (id === 'courses') {
    return (
      <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6.5C7 5 9.8 5.2 12 7v11.5c-2.2-1.8-5-2-8-0.5z" />
        <path d="M20 6.5C17 5 14.2 5.2 12 7v11.5c2.2-1.8 5-2 8-0.5z" />
      </svg>
    );
  }
  if (id === 'pages') {
    return (
      <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <path d="M3.5 9.5h17M9 9.5v10" />
      </svg>
    );
  }
  return (
    <svg className={styles.navIcon} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c.8-3.4 3.2-5 7-5s6.2 1.6 7 5" />
    </svg>
  );
}

export function AdminShellLayout({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onRefresh,
  onSignOut,
  founderEmail,
  bookingsAlertCount,
  coursesAlertCount,
  alerts,
  notifications = [],
  unreadNotificationCount = 0,
  onJumpToAlert,
  onClickNotification,
  onMarkAllNotificationsRead,
  toast,
  onDismissToast,
  children,
}: AdminShellLayoutProps) {
  const { settings } = useSiteShell();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [showEarlierNotifs, setShowEarlierNotifs] = useState(false);
  const bellBtnRef = useRef<HTMLButtonElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const alertsWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!alertsOpen && !mobileOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (alertsOpen) {
          setAlertsOpen(false);
          bellBtnRef.current?.focus({ preventScroll: true });
        }
        if (mobileOpen) {
          setMobileOpen(false);
          menuBtnRef.current?.focus({ preventScroll: true });
        }
      }
    };

    const onPointerDown = (event: MouseEvent) => {
      if (alertsOpen && alertsWrapRef.current && !alertsWrapRef.current.contains(event.target as Node)) {
        setAlertsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [alertsOpen, mobileOpen]);

  const hasDanger =
    alerts.some((a) => a.severity === 'danger') ||
    notifications.some((n) => !n.isRead && n.severity === 'danger');
  const hasWarning =
    alerts.some((a) => a.severity === 'warning') ||
    unreadNotificationCount > 0;

  const navItems: Array<{
    id: AdminSectionTab;
    label: string;
    badgeCount?: number;
    badgeTone?: 'danger' | 'warning';
  }> = [
    { id: 'overview', label: 'Dashboard' },
    {
      id: 'bookings',
      label: 'Bookings',
      badgeCount: bookingsAlertCount,
      badgeTone: hasDanger ? 'danger' : 'warning',
    },
    { id: 'availability', label: 'Availability' },
    {
      id: 'courses',
      label: 'Free Course',
      badgeCount: coursesAlertCount,
      badgeTone: 'warning',
    },
    { id: 'pages', label: 'Website Pages' },
    { id: 'account', label: 'Profile' },
  ];

  const initials = (founderEmail || 'FA').slice(0, 2).toUpperCase();

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchQuery);
  };

  return (
    <div className={styles.shell}>
      {mobileOpen ? (
        <div
          className={styles.backdrop}
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`}
        aria-label="Founder Admin Navigation"
      >
        <div>
          <div className={styles.brandBlock}>
            <div className={styles.brandIdentity}>
              <img
                src={settings.logoUrl}
                alt={settings.brandName}
                className={styles.brandLogo}
              />
              <span className={styles.consoleTag}>Founder Admin</span>
            </div>
            <button
              type="button"
              className={styles.drawerCloseBtn}
              aria-label="Close admin menu"
              onClick={() => setMobileOpen(false)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav className={styles.navList}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileOpen(false);
                  }}
                >
                  <span className={styles.navLeft}>
                    <SidebarIcon id={item.id} />
                    <span>{item.label}</span>
                  </span>

                  {item.badgeCount && item.badgeCount > 0 ? (
                    <span
                      className={
                        item.badgeTone === 'danger' ? styles.navBadgeDanger : styles.navBadgeWarn
                      }
                    >
                      {item.badgeCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className={styles.sidebarFooter}>
          <div
            className={`${styles.healthChip} ${
              hasDanger
                ? styles.healthDanger
                : hasWarning
                  ? styles.healthWarning
                  : styles.healthSuccess
            }`}
          >
            <span className={styles.healthDot} aria-hidden="true" />
            <span>
              {hasDanger
                ? 'Urgent action required'
                : hasWarning
                  ? 'Pending reviews active'
                  : 'All systems normal'}
            </span>
          </div>

          <Button variant="secondary" onClick={() => void onSignOut()}>
            Sign out
          </Button>
        </div>
      </aside>

      <div className={styles.mainArea}>
        <header className={styles.topBar}>
          <div className={styles.topLeft}>
            <button
              ref={menuBtnRef}
              type="button"
              className={styles.menuBtn}
              aria-label="Toggle admin sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <form className={styles.searchForm} onSubmit={handleSearch}>
              <svg className={styles.searchIcon} viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                type="search"
                className={styles.searchInput}
                placeholder="Search booking reference, visitor, or email..."
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                aria-label="Search bookings"
              />
            </form>
          </div>

          <div ref={alertsWrapRef} className={styles.topRight}>
            <button
              type="button"
              className={styles.iconActionBtn}
              aria-label="Refresh admin data"
              title="Refresh all"
              onClick={onRefresh}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
            </button>

            <button
              ref={bellBtnRef}
              type="button"
              className={styles.iconActionBtn}
              aria-label={`Notifications and alerts${unreadNotificationCount > 0 ? ` (${unreadNotificationCount} unread)` : ''}`}
              aria-expanded={alertsOpen}
              onClick={() => setAlertsOpen((prev) => !prev)}
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadNotificationCount > 0 ? (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    minWidth: '17px',
                    height: '17px',
                    padding: '0 4px',
                    borderRadius: '999px',
                    background: hasDanger ? 'var(--color-brand)' : 'var(--color-amber)',
                    color: '#111112',
                    fontSize: '10px',
                    fontWeight: 800,
                    display: 'grid',
                    placeItems: 'center',
                    lineHeight: 1,
                  }}
                >
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </span>
              ) : (
                <span
                  className={
                    hasDanger ? styles.bellDotDanger : hasWarning ? styles.bellDotWarn : styles.bellDotOk
                  }
                />
              )}
            </button>

            <button
              type="button"
              className={styles.founderPill}
              style={{ cursor: 'pointer', color: 'inherit', textAlign: 'left' }}
              onClick={() => onSelectTab('account')}
              title="Open Founder Profile"
            >
              <span className={styles.avatarCircle} aria-hidden="true">
                {initials}
              </span>
              <div className={styles.founderMeta}>
                <span className={styles.founderName}>{founderEmail || 'admin@bfb.com'}</span>
                <span className={styles.founderRole}>Founder</span>
              </div>
            </button>

            {alertsOpen ? (
              <div className={styles.alertsPopover} role="dialog" aria-label="Notifications and warnings">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <strong style={{ fontSize: '13.5px' }}>
                    Notifications{unreadNotificationCount > 0 ? ` (${unreadNotificationCount})` : ''}
                  </strong>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {unreadNotificationCount > 0 && onMarkAllNotificationsRead ? (
                      <button
                        type="button"
                        className={styles.alertJumpBtn}
                        onClick={onMarkAllNotificationsRead}
                      >
                        Mark all read
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className={styles.alertJumpBtn}
                      onClick={() => setAlertsOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                </div>

                {alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`${styles.notifCard} ${
                      alert.severity === 'danger'
                        ? styles.notifDanger
                        : alert.severity === 'warning'
                          ? styles.notifWarn
                          : styles.notifSuccess
                    }`}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className={styles.notifTitle}>{alert.title}</div>
                      <div className={styles.notifBody}>{alert.detail}</div>
                    </div>
                    <button
                      type="button"
                      className={styles.notifViewBtn}
                      onClick={() => {
                        if (onJumpToAlert) {
                          onJumpToAlert(alert);
                        } else {
                          onSelectTab(alert.targetTab);
                        }
                        setAlertsOpen(false);
                      }}
                    >
                      Open
                    </button>
                  </div>
                ))}

                {notifications.length === 0 && alerts.length === 0 ? (
                  <div className={`${styles.notifCard} ${styles.notifSuccess}`}>
                    <span className={styles.notifBody} style={{ marginTop: 0 }}>
                      No notifications or active warnings yet.
                    </span>
                  </div>
                ) : (() => {
                  const unreadNotifs = notifications.filter((n) => !n.isRead);
                  const readNotifs = notifications.filter((n) => n.isRead);
                  const visibleReadNotifs = showEarlierNotifs ? readNotifs.slice(0, 8) : [];

                  const renderNotifCard = (n: BookingNotificationItem) => {
                    const accentClass =
                      n.severity === 'danger'
                        ? styles.notifDanger
                        : n.severity === 'warning'
                          ? styles.notifWarn
                          : styles.notifSuccess;
                    const dotColor =
                      n.severity === 'danger'
                        ? 'var(--color-brand)'
                        : n.severity === 'warning'
                          ? 'var(--color-amber)'
                          : 'var(--color-success)';

                    return (
                      <div
                        key={n.id}
                        className={`${styles.notifCard} ${accentClass} ${n.isRead ? styles.notifCardRead : ''}`}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className={styles.notifTitle}>
                            {!n.isRead ? (
                              <span
                                aria-label="Unread"
                                className={styles.notifUnreadDot}
                                style={{ background: dotColor }}
                              />
                            ) : null}
                            <span>{n.title}</span>
                          </div>
                          <div className={styles.notifBody}>{n.message}</div>
                          <div className={styles.notifTime}>
                            {new Date(n.createdAt).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.notifViewBtn}
                          onClick={() => {
                            onClickNotification?.(n);
                            setAlertsOpen(false);
                          }}
                        >
                          View
                        </button>
                      </div>
                    );
                  };

                  return (
                    <>
                      {unreadNotifs.length === 0 && notifications.length > 0 && alerts.length === 0 ? (
                        <div className={`${styles.notifCard} ${styles.notifSuccess}`}>
                          <span className={styles.notifBody} style={{ marginTop: 0 }}>
                            All caught up — no unread updates.
                          </span>
                        </div>
                      ) : null}
                      {unreadNotifs.slice(0, 8).map(renderNotifCard)}
                      {visibleReadNotifs.map(renderNotifCard)}
                      {readNotifs.length > 0 ? (
                        <button
                          type="button"
                          className={styles.notifToggleBtn}
                          onClick={() => setShowEarlierNotifs((v) => !v)}
                        >
                          {showEarlierNotifs
                            ? 'Hide earlier updates'
                            : `Show earlier updates (${Math.min(readNotifs.length, 8)})`}
                        </button>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            ) : null}
          </div>
        </header>

        <main className={styles.workspaceBody}>{children}</main>
      </div>

      {toast ? (
        <div
          className={styles.toastWrap}
          role={toast.tone === 'danger' ? 'alert' : 'status'}
          aria-live={toast.tone === 'danger' ? 'assertive' : 'polite'}
        >
          <div
            className={`${styles.toastCard} ${
              toast.tone === 'danger'
                ? styles.toastDanger
                : toast.tone === 'warning'
                  ? styles.toastWarning
                  : styles.toastSuccess
            }`}
          >
            <span>{toast.text}</span>
            {onDismissToast ? (
              <button
                type="button"
                className={styles.toastCloseBtn}
                aria-label="Dismiss notification"
                onClick={onDismissToast}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
