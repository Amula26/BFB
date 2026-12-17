import { useMemo, useState } from 'react';
import type { AdminSectionTab } from '../../pages/AdminBookingsPage';
import type {
  AdminAvailabilityResponse,
  AdminBookingItem,
  AdminBookingsOverviewResponse,
} from '../../services/adminBookingService';
import type { AdminCourseLibraryResponse } from '../../services/adminCourseService';
import { StatusPill } from '../ui/StatusPill';
import type { AdminWarningAlert } from './AdminShellLayout';
import styles from './AdminOverviewPanel.module.css';

interface AdminOverviewPanelProps {
  overview: AdminBookingsOverviewResponse;
  bookings: AdminBookingItem[];
  availabilityData: AdminAvailabilityResponse | null;
  courseLibrary: AdminCourseLibraryResponse | null;
  alerts: AdminWarningAlert[];
  onNavigateTab: (tab: AdminSectionTab) => void;
  onOpenBookingsFilter?: (statusFilter: string) => void;
  onInspectBooking: (bookingId: number) => void;
  onFilterDate?: (dateIso: string) => void;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getTodayIsoIst(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getBookingTone(status: string): 'brand' | 'amber' | 'success' {
  if (status === 'refund_required' || status === 'cancelled' || status === 'expired') {
    return 'brand';
  }
  if (status === 'pending_payment') {
    return 'amber';
  }
  return 'success';
}

export function AdminOverviewPanel({
  overview,
  bookings,
  availabilityData,
  courseLibrary,
  alerts,
  onNavigateTab,
  onOpenBookingsFilter,
  onInspectBooking,
  onFilterDate,
}: AdminOverviewPanelProps) {
  const todayIso = useMemo(() => getTodayIsoIst(), []);
  const [calYear, setCalYear] = useState(() => Number(todayIso.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(todayIso.slice(5, 7)) - 1);
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const courses = courseLibrary?.courses ?? [];
  const lessons = courseLibrary?.lessons ?? [];
  const topics = courseLibrary?.topics ?? [];

  const publishedCoursesCount = courseLibrary?.schemaReady
    ? courses.filter((c) => c.publish_status === 'published').length
    : 1;
  const totalCoursesCount = courseLibrary?.schemaReady ? courses.length : 1;

  const unlockedLessons = lessons.filter(
    (l) => l.publish_status === 'published' && !l.is_locked
  ).length;
  const unlockedTopics = topics.filter(
    (t) => (t.publish_status ?? 'published') === 'published' && !t.is_locked
  ).length;
  const courseUnlockPct =
    lessons.length > 0 ? Math.round((unlockedLessons / lessons.length) * 100) : 0;

  const priorityQueue = useMemo(() => {
    return [...bookings]
      .sort((a, b) => {
        const rank = (s: string) =>
          s === 'refund_required'
            ? 0
            : s === 'pending_payment'
              ? 1
              : s === 'confirmed' || s === 'rescheduled'
                ? 2
                : 3;
        return rank(a.status) - rank(b.status);
      })
      .slice(0, 6);
  }, [bookings]);

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, { confirmed: number; pending: number; urgent: number }>();
    for (const b of bookings) {
      const cur = map.get(b.bookingDate) ?? { confirmed: 0, pending: 0, urgent: 0 };
      if (b.status === 'confirmed' || b.status === 'rescheduled') cur.confirmed += 1;
      else if (b.status === 'pending_payment') cur.pending += 1;
      else if (b.status === 'refund_required') cur.urgent += 1;
      map.set(b.bookingDate, cur);
    }
    return map;
  }, [bookings]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const daysInPrev = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const day = daysInPrev - i;
      const dt = new Date(Date.UTC(calYear, calMonth - 1, day));
      cells.push({ iso: dt.toISOString().slice(0, 10), day, inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(Date.UTC(calYear, calMonth, d));
      cells.push({ iso: dt.toISOString().slice(0, 10), day: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (firstWeekday + daysInMonth) + 1;
      const dt = new Date(Date.UTC(calYear, calMonth + 1, nextDay));
      cells.push({ iso: dt.toISOString().slice(0, 10), day: nextDay, inMonth: false });
    }
    return cells;
  }, [calYear, calMonth]);

  const stepMonth = (delta: number) => {
    const dt = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(dt.getUTCFullYear());
    setCalMonth(dt.getUTCMonth());
  };

  const selectedDayInfo = bookingsByDate.get(selectedDate);
  const feeDisplay = `₹${Math.round((availabilityData?.settings.fee_paise ?? 99900) / 100)}`;
  const activeAlertBanner = alerts.find((a) => a.severity === 'danger') ?? alerts[0] ?? null;

  return (
    <div className={styles.root}>
      {activeAlertBanner ? (
        <div
          className={
            activeAlertBanner.severity === 'danger' ? styles.bannerDanger : styles.bannerWarning
          }
          role="status"
        >
          <span>
            <strong>{activeAlertBanner.title}:</strong> {activeAlertBanner.detail}
          </span>
          <button
            type="button"
            className={styles.bannerBtn}
            onClick={() => {
              if (activeAlertBanner.id === 'refund-required' && onOpenBookingsFilter) {
                onOpenBookingsFilter('refund_required');
              } else if (activeAlertBanner.id === 'pending-holds' && onOpenBookingsFilter) {
                onOpenBookingsFilter('pending_payment');
              } else {
                onNavigateTab(activeAlertBanner.targetTab);
              }
            }}
          >
            Review
          </button>
        </div>
      ) : null}

      <section className={styles.kpiStrip} aria-label="Key consultation and course metrics">
        <button
          type="button"
          className={styles.kpiCard}
          onClick={() =>
            onOpenBookingsFilter ? onOpenBookingsFilter('upcoming') : onNavigateTab('bookings')
          }
        >
          <span className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Upcoming sessions</span>
            <span className={styles.dotSuccess} aria-hidden="true" />
          </span>
          <strong className={styles.kpiValue}>{overview.kpis.upcoming}</strong>
          <span className={styles.kpiSub}>
            {overview.kpis.completed} completed · {overview.kpis.total} total
          </span>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() =>
            onOpenBookingsFilter
              ? onOpenBookingsFilter('pending_payment')
              : onNavigateTab('bookings')
          }
        >
          <span className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Pending holds</span>
            <span
              className={overview.kpis.pendingPayment > 0 ? styles.dotAmber : styles.dotMuted}
              aria-hidden="true"
            />
          </span>
          <strong className={styles.kpiValue}>{overview.kpis.pendingPayment}</strong>
          <span className={styles.kpiSub}>
            {overview.kpis.pendingPayment > 0
              ? 'Awaiting confirmation or hold expiry'
              : 'No unpaid holds open'}
          </span>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() =>
            onOpenBookingsFilter
              ? onOpenBookingsFilter('refund_required')
              : onNavigateTab('bookings')
          }
        >
          <span className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Refund follow-ups</span>
            <span
              className={overview.kpis.refundRequired > 0 ? styles.dotDanger : styles.dotSuccess}
              aria-hidden="true"
            />
          </span>
          <strong className={styles.kpiValue}>{overview.kpis.refundRequired}</strong>
          <span className={styles.kpiSub}>
            {overview.kpis.refundRequired > 0
              ? 'Cancelled paid bookings needing review'
              : `${availabilityData?.settings.booking_window_days ?? 10}d window · ${feeDisplay}`}
          </span>
        </button>

        <button
          type="button"
          className={styles.kpiCard}
          onClick={() => onNavigateTab('courses')}
        >
          <span className={styles.kpiTop}>
            <span className={styles.kpiLabel}>Unlocked lessons</span>
            <span
              className={unlockedLessons > 0 ? styles.dotSuccess : styles.dotAmber}
              aria-hidden="true"
            />
          </span>
          <strong className={styles.kpiValue}>
            {unlockedLessons}
            <span className={styles.kpiDenom}>/{lessons.length}</span>
          </strong>
          <span className={styles.kpiSub}>
            {publishedCoursesCount}/{totalCoursesCount} course published · {unlockedTopics} open topics
          </span>
        </button>
      </section>

      <div className={styles.mainGrid}>
        <div className={styles.colStack}>
          <section className={styles.card} aria-label="Booking decision queue">
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Action Queue</h2>
                <p className={styles.cardSubtitle}>
                  Click any booking to confirm, reschedule, cancel, or edit notes.
                </p>
              </div>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() =>
                  onOpenBookingsFilter ? onOpenBookingsFilter('all') : onNavigateTab('bookings')
                }
              >
                All bookings ({bookings.length}) →
              </button>
            </div>

            {priorityQueue.length === 0 ? (
              <div className={styles.emptyBox}>
                No bookings recorded yet. Confirm availability rules to accept new sessions.
              </div>
            ) : (
              <div className={styles.queueList}>
                {priorityQueue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={styles.queueRow}
                    onClick={() => onInspectBooking(item.id)}
                  >
                    <div className={styles.queueMain}>
                      <div className={styles.queueTitleLine}>
                        <strong className={styles.queueTitle}>{item.visitorName}</strong>
                        <span className={styles.queueRef}>{item.referenceCode}</span>
                      </div>
                      <span className={styles.queueMeta}>
                        {item.bookingDate} · {item.slotLabel} · {item.topic}
                      </span>
                    </div>
                    <div className={styles.queueRight}>
                      <StatusPill
                        label={item.status.replace('_', ' ')}
                        tone={getBookingTone(item.status)}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className={styles.card} aria-label="Course library status">
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>Free Course Library</h2>
                <p className={styles.cardSubtitle}>
                  {publishedCoursesCount} of {totalCoursesCount} course(s) public · {topics.length}{' '}
                  topics configured
                </p>
              </div>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => onNavigateTab('courses')}
              >
                Open studio →
              </button>
            </div>

            <div className={styles.progressWrap}>
              <div className={styles.progressHead}>
                <span>Publicly unlocked lessons</span>
                <strong>
                  {unlockedLessons} of {lessons.length} ({courseUnlockPct}%)
                </strong>
              </div>
              <div className={styles.progressTrack}>
                <div
                  className={
                    unlockedLessons > 0 ? styles.progressFillSuccess : styles.progressFillAmber
                  }
                  style={{ width: `${courseUnlockPct}%` }}
                />
              </div>
            </div>
          </section>
        </div>

        <div className={styles.colStack}>
          <section className={styles.card} aria-label="Consultation schedule calendar">
            <div className={styles.calHeader}>
              <h2 className={styles.cardTitle}>
                {MONTH_NAMES[calMonth]} {calYear}
              </h2>
              <div className={styles.calNav}>
                <button
                  type="button"
                  className={styles.calNavBtn}
                  onClick={() => stepMonth(-1)}
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className={styles.calNavBtn}
                  onClick={() => stepMonth(1)}
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>
            </div>

            <div className={styles.calWeekdays}>
              <span>SUN</span>
              <span>MON</span>
              <span>TUE</span>
              <span>WED</span>
              <span>THU</span>
              <span>FRI</span>
              <span>SAT</span>
            </div>

            <div className={styles.calGrid}>
              {calendarCells.map((cell) => {
                const counts = bookingsByDate.get(cell.iso);
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={`${styles.calDay} ${!cell.inMonth ? styles.calDayMuted : ''} ${
                      isToday && !isSelected ? styles.calDayToday : ''
                    } ${isSelected ? styles.calDaySelected : ''}`}
                    aria-label={`${cell.iso}${counts ? `, ${counts.confirmed} confirmed, ${counts.pending} pending` : ''}`}
                  >
                    <span>{cell.day}</span>
                    {counts ? (
                      <span className={styles.calDots}>
                        {counts.confirmed > 0 ? <i className={styles.dotGreen} /> : null}
                        {counts.pending > 0 ? <i className={styles.dotAmber} /> : null}
                        {counts.urgent > 0 ? <i className={styles.dotRed} /> : null}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className={styles.calFooter}>
              <span>
                <strong>{selectedDate}:</strong> {selectedDayInfo?.confirmed ?? 0} confirmed ·{' '}
                {selectedDayInfo?.pending ?? 0} pending
              </span>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => {
                  if (onFilterDate) {
                    onFilterDate(selectedDate);
                  } else {
                    onNavigateTab('bookings');
                  }
                }}
              >
                Filter day →
              </button>
            </div>
          </section>

          {alerts.length > 0 ? (
            <section className={styles.card} aria-label="Attention items">
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Attention Needed ({alerts.length})</h2>
                  <p className={styles.cardSubtitle}>Items recommended for review</p>
                </div>
              </div>
              <div className={styles.alertStack}>
                {alerts.map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    className={
                      al.severity === 'danger' ? styles.alertRowDanger : styles.alertRowWarning
                    }
                    onClick={() => {
                      if (al.id === 'refund-required' && onOpenBookingsFilter) {
                        onOpenBookingsFilter('refund_required');
                      } else if (al.id === 'pending-holds' && onOpenBookingsFilter) {
                        onOpenBookingsFilter('pending_payment');
                      } else {
                        onNavigateTab(al.targetTab);
                      }
                    }}
                  >
                    <div className={styles.alertText}>
                      <strong>{al.title}</strong>
                      <span>{al.detail}</span>
                    </div>
                    <span className={styles.alertGo}>Open →</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
