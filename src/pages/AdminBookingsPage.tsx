import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminAvailabilityPanel } from '../components/admin/AdminAvailabilityPanel';
import { AdminCourseManagerPanel } from '../components/admin/AdminCourseManagerPanel';
import { AdminFounderAccountPanel } from '../components/admin/AdminFounderAccountPanel';
import { AdminOverviewPanel } from '../components/admin/AdminOverviewPanel';
import { AdminWebsiteCmsPanel } from '../components/admin/AdminWebsiteCmsPanel';
import {
  AdminShellLayout,
  type AdminToastMessage,
  type AdminWarningAlert,
} from '../components/admin/AdminShellLayout';
import { FounderLoginCard } from '../components/admin/FounderLoginCard';
import { TimeSlotSelector } from '../components/consulting/TimeSlotSelector';
import { Button } from '../components/ui/Button';
import { FormField } from '../components/ui/FormField';
import { SectionFeedback } from '../components/ui/SectionFeedback';
import { StatusPill } from '../components/ui/StatusPill';
import type { Session } from '@supabase/supabase-js';
import { adminSupabase, EdgeFunctionError } from '../lib/supabaseClient';
import {
  adminAcceptReschedule,
  adminCancelBooking,
  adminCompleteBooking,
  adminConfirmBooking,
  adminMarkNotificationsRead,
  adminMarkRefundCompleted,
  adminRescheduleBooking,
  adminUpdateBookingNote,
  adminWithdrawReschedule,
  fetchAdminAvailability,
  fetchAdminBookingDetail,
  fetchAdminBookingsList,
  fetchAdminBookingsOverview,
  type AdminAvailabilityResponse,
  type AdminBookingDetailResponse,
  type AdminBookingItem,
  type AdminBookingsOverviewResponse,
  type BookingNotificationItem,
} from '../services/adminBookingService';
import {
  fetchAdminCourseLibrary,
  type AdminCourseLibraryResponse,
} from '../services/adminCourseService';
import { fetchAllAdminCmsData, type AdminCmsBundle } from '../services/adminCmsService';
import {
  fetchAvailability,
  formatBookingDate,
  type AvailabilityResponse,
} from '../services/bookingService';
import {
  useCoursesContent,
  useSiteShell,
  useSiteShellState,
} from '../state/SiteContentContext';
import { signOutFounderAdmin } from '../services/lmsService';
import styles from './AdminBookingsPage.module.css';

export type AdminSectionTab =
  | 'overview'
  | 'bookings'
  | 'availability'
  | 'courses'
  | 'pages'
  | 'account';

function getBookingStatusTone(status: string): 'brand' | 'amber' | 'success' {
  if (status === 'confirmed' || status === 'completed') return 'success';
  if (status === 'rescheduled' || status === 'pending_payment') return 'amber';
  return 'brand';
}

export function AdminBookingsPage({ initialTab = 'overview' }: { initialTab?: AdminSectionTab }) {
  const navigate = useNavigate();
  const { settings } = useSiteShell();
  const { invalidateAllPublicCaches } = useSiteShellState();
  const { invalidateCoursesCache } = useCoursesContent();

  const [adminSession, setAdminSession] = useState<Session | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    adminSupabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setAdminSession(data.session ?? null);
        setAdminAuthLoading(false);
      })
      .catch(() => {
        if (active) setAdminAuthLoading(false);
      });

    const { data: listener } = adminSupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setAdminSession(nextSession ?? null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const session = adminSession;
  const user = adminSession?.user ?? null;
  const isAuthenticated = Boolean(adminSession?.user);
  const isLoading = adminAuthLoading;
  const signOut = signOutFounderAdmin;

  const [activeTab, setActiveTab] = useState<AdminSectionTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleSelectTab = useCallback(
    (tab: AdminSectionTab) => {
      setActiveTab(tab);
      const routeMap: Record<AdminSectionTab, string> = {
        overview: '/admin',
        bookings: '/admin/bookings',
        availability: '/admin/availability',
        courses: '/admin/courses',
        pages: '/admin/pages',
        account: '/admin/profile',
      };
      navigate(routeMap[tab], { replace: true });
    },
    [navigate]
  );
  const [authState, setAuthState] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminBookingsOverviewResponse | null>(null);
  const [courseLibrary, setCourseLibrary] = useState<AdminCourseLibraryResponse | null>(null);
  const [cmsData, setCmsData] = useState<AdminCmsBundle | null>(null);
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [listLoading, setListLoading] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminBookingDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [actionMode, setActionMode] = useState<'confirm' | 'reschedule' | 'cancel' | 'complete' | null>(
    null
  );
  const [actionNote, setActionNote] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedSlot, setReschedSlot] = useState('');
  const [slotAvail, setSlotAvail] = useState<AvailabilityResponse | null>(null);
  const [slotAvailLoading, setSlotAvailLoading] = useState(false);

  const [adminNotesDraft, setAdminNotesDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);

  const showToast = useCallback((tone: AdminToastMessage['tone'], text: string) => {
    setToast({ tone, text });
  }, []);

  useEffect(() => {
    if (!toast || toast.tone === 'danger') return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const [availabilityData, setAvailabilityData] = useState<AdminAvailabilityResponse | null>(null);

  const accessToken = session?.access_token ?? '';

  const loadList = useCallback(
    async (token: string, overrides?: { statusFilter?: string; search?: string; dateFrom?: string; dateTo?: string }) => {
      setListLoading(true);
      try {
        const res = await fetchAdminBookingsList(token, {
          statusFilter: overrides?.statusFilter ?? statusFilter,
          search: overrides?.search ?? searchText,
          dateFrom: overrides?.dateFrom ?? dateFrom,
          dateTo: overrides?.dateTo ?? dateTo,
        });
        setBookings(res.bookings);
      } catch (err) {
        setFeedbackError(err instanceof Error ? err.message : 'Unable to load bookings.');
      } finally {
        setListLoading(false);
      }
    },
    [statusFilter, searchText, dateFrom, dateTo]
  );

  const openBookingsWithFilter = useCallback(
    (nextStatusFilter: string) => {
      setStatusFilter(nextStatusFilter);
      setDateFrom('');
      setDateTo('');
      setSearchText('');
      setSelectedId(null);
      handleSelectTab('bookings');
      if (accessToken) {
        void loadList(accessToken, {
          statusFilter: nextStatusFilter,
          dateFrom: '',
          dateTo: '',
          search: '',
        });
      }
    },
    [accessToken, handleSelectTab, loadList]
  );

  const loadDetail = useCallback(async (token: string, bookingId: number) => {
    setDetailLoading(true);
    try {
      const res = await fetchAdminBookingDetail(token, bookingId);
      setDetail(res);
      setAdminNotesDraft(res.booking.adminNotes);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to load booking detail.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (!accessToken) return;
    setAuthState('loading');
    setAuthError(null);
    try {
      const ov = await fetchAdminBookingsOverview(accessToken);
      if (ov.role !== 'founder') {
        setAuthState('forbidden');
        setAuthError('Founder privileges are strictly required.');
        return;
      }
      setOverview(ov);
      setAuthState('ready');
      await Promise.all([
        fetchAdminBookingsList(accessToken, { statusFilter, search: searchText, dateFrom, dateTo }).then(
          (res) => setBookings(res.bookings)
        ),
        fetchAdminAvailability(accessToken).then(setAvailabilityData),
        fetchAdminCourseLibrary(accessToken)
          .then(setCourseLibrary)
          .catch(() => setCourseLibrary(null)),
        fetchAllAdminCmsData(accessToken)
          .then(setCmsData)
          .catch(() => setCmsData(null)),
      ]);
    } catch (err) {
      if (err instanceof EdgeFunctionError && (err.status === 401 || err.status === 403)) {
        setAuthState('forbidden');
        setAuthError(err.message);
      } else {
        setAuthState('error');
        setAuthError(err instanceof Error ? err.message : 'Failed to connect to admin service.');
      }
    }
  }, [accessToken, statusFilter, searchText, dateFrom, dateTo]);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated || !accessToken) {
      setAuthState('forbidden');
      return;
    }
    void loadAll();
  }, [isLoading, isAuthenticated, accessToken, loadAll]);

  // Poll overview & list periodically so client cancellations and reschedule requests notify live
  useEffect(() => {
    if (authState !== 'ready' || !accessToken) return;
    const syncLive = () => {
      void fetchAdminBookingsOverview(accessToken)
        .then((ov) => setOverview(ov))
        .catch(() => undefined);
    };
    const onFocus = () => syncLive();
    window.addEventListener('focus', onFocus);
    const id = window.setInterval(syncLive, 25_000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(id);
    };
  }, [authState, accessToken]);

  const handleSelectBooking = (bookingId: number) => {
    setSelectedId(bookingId);
    setActionMode(null);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    if (accessToken) {
      void loadDetail(accessToken, bookingId);
    }
  };

  const openRescheduleBox = async () => {
    setActionMode('reschedule');
    setReschedDate('');
    setReschedSlot('');
    setActionNote('');
    setFeedbackError(null);
    setSlotAvailLoading(true);
    try {
      const avail = await fetchAvailability();
      setSlotAvail(avail);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to load live slots.');
    } finally {
      setSlotAvailLoading(false);
    }
  };

  const refreshAfterMutation = async (bookingId: number) => {
    if (!accessToken) return;
    const ov = await fetchAdminBookingsOverview(accessToken);
    setOverview(ov);
    await Promise.all([loadList(accessToken), loadDetail(accessToken, bookingId)]);
  };

  const handleConfirmHold = async (bookingId: number) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminConfirmBooking(accessToken, bookingId, actionNote);
      setActionMode(null);
      setActionNote('');
      await refreshAfterMutation(bookingId);
      setFeedbackSuccess('Booking confirmed.');
      showToast('success', 'Consultation booking confirmed.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to confirm booking.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleRescheduleSubmit = async (bookingId: number) => {
    if (!accessToken || !reschedDate || !reschedSlot) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminRescheduleBooking(accessToken, bookingId, reschedDate, reschedSlot, actionNote);
      setActionMode(null);
      setActionNote('');
      await refreshAfterMutation(bookingId);
      setFeedbackSuccess('Reschedule proposal sent to client for approval.');
      showToast('success', 'Reschedule proposal sent. Client will be notified to accept, counter, or cancel.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not propose reschedule.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptClientReschedule = async (bookingId: number, requestId: number) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminAcceptReschedule(accessToken, bookingId, requestId);
      await refreshAfterMutation(bookingId);
      setFeedbackSuccess('Client reschedule request approved and slot updated.');
      showToast('success', 'Client reschedule approved and confirmed.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not approve reschedule request.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawAdminReschedule = async (bookingId: number) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminWithdrawReschedule(accessToken, bookingId);
      await refreshAfterMutation(bookingId);
      setFeedbackSuccess('Reschedule proposal withdrawn; original slot remains confirmed.');
      showToast('success', 'Proposal withdrawn.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to withdraw proposal.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleMarkRefundCompleted = async (bookingId: number) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminMarkRefundCompleted(accessToken, bookingId);
      await refreshAfterMutation(bookingId);
      setFeedbackSuccess('Refund settlement recorded and client notified.');
      showToast('success', 'Refund marked completed.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to record refund completion.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleClickNotification = async (notification: BookingNotificationItem) => {
    if (accessToken && !notification.isRead) {
      void adminMarkNotificationsRead(accessToken, notification.id).then(() => {
        void fetchAdminBookingsOverview(accessToken).then(setOverview).catch(() => undefined);
      });
    }
    handleSelectTab('bookings');
    if (notification.bookingId) {
      setStatusFilter('all');
      if (accessToken) {
        void loadList(accessToken, { statusFilter: 'all' });
      }
      handleSelectBooking(notification.bookingId);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!accessToken) return;
    await adminMarkNotificationsRead(accessToken).catch(() => undefined);
    const ov = await fetchAdminBookingsOverview(accessToken).catch(() => null);
    if (ov) setOverview(ov);
  };

  const handleCancelSubmit = async (bookingId: number) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await adminCancelBooking(accessToken, bookingId, cancelReason);
      setActionMode(null);
      setCancelReason('');
      await refreshAfterMutation(bookingId);
      const cancelMsg =
        res.booking.status === 'refund_required'
          ? 'Booking cancelled and marked for refund review.'
          : 'Booking cancelled and slot released.';
      setFeedbackSuccess(cancelMsg);
      showToast(res.booking.status === 'refund_required' ? 'warning' : 'success', cancelMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not cancel booking.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteSubmit = async (bookingId: number) => {
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminCompleteBooking(accessToken, bookingId, actionNote);
      setActionMode(null);
      setActionNote('');
      await refreshAfterMutation(bookingId);
      setFeedbackSuccess('Booking marked completed.');
      showToast('success', 'Booking marked completed.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to mark booking completed.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAdminNote = async (event: FormEvent, bookingId: number) => {
    event.preventDefault();
    if (!accessToken) return;
    setBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await adminUpdateBookingNote(accessToken, bookingId, adminNotesDraft);
      await loadDetail(accessToken, bookingId);
      setFeedbackSuccess('Internal admin note saved.');
      showToast('success', 'Internal booking note saved.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save internal note.';
      setFeedbackError(msg);
      showToast('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const alerts = useMemo<AdminWarningAlert[]>(() => {
    const list: AdminWarningAlert[] = [];
    if (overview && overview.kpis.refundRequired > 0) {
      list.push({
        id: 'refund-required',
        severity: 'danger',
        title: 'Refund Action Required',
        detail: `${overview.kpis.refundRequired} booking(s) flagged for refund review.`,
        targetTab: 'bookings',
      });
    }
    if (overview && (overview.kpis.pendingClientRescheduleApprovals ?? 0) > 0) {
      list.push({
        id: 'pending-reschedules',
        severity: 'warning',
        title: 'Client Reschedule Requests',
        detail: `${overview.kpis.pendingClientRescheduleApprovals} client reschedule request(s) waiting your response.`,
        targetTab: 'bookings',
      });
    }
    if (overview && overview.kpis.pendingPayment > 0) {
      list.push({
        id: 'pending-holds',
        severity: 'warning',
        title: 'Pending Booking Holds',
        detail: `${overview.kpis.pendingPayment} consultation hold(s) waiting confirmation or expiry.`,
        targetTab: 'bookings',
      });
    }
    if (courseLibrary && !courseLibrary.schemaReady) {
      list.push({
        id: 'migration-0012',
        severity: 'warning',
        title: 'Migration 0012 Pending',
        detail: 'Apply 0012 to activate multi-course creation, topic locks, and audit logs.',
        targetTab: 'courses',
      });
    }
    return list;
  }, [overview, courseLibrary]);

  if (isLoading || authState === 'loading') {
    return (
      <div className="container main-content">
        <div className="page">
          <SectionFeedback mode="loading" message="Checking administrator permissions..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="container main-content" style={{ paddingTop: '48px' }}>
        <div className="page">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
            <img
              src={settings.logoUrl}
              alt={settings.brandName}
              style={{ height: '42px', width: 'auto', objectFit: 'contain' }}
            />
          </div>
          <FounderLoginCard />
        </div>
      </div>
    );
  }

  if (authState === 'forbidden') {
    return (
      <div className="container main-content" style={{ paddingTop: '48px' }}>
        <div className="page">
          <div className={styles.guardPanel} role="alert">
            <h1 className="page-title" style={{ fontSize: 'var(--text-h2)' }}>
              Founder access required
            </h1>
            <p className="lead" style={{ marginBottom: '20px' }}>
              {authError ||
                `Signed in as ${user?.email || 'a consultation profile'}, which does not have founder admin privileges.`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={() => void signOut()}>
                Switch to Founder Login
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (authState === 'error' || !overview) {
    return (
      <div className="container main-content" style={{ paddingTop: '48px' }}>
        <div className="page">
          <SectionFeedback
            mode="error"
            message={authError || 'Unable to load admin bookings.'}
            retryLabel="Retry"
            onRetry={() => void loadAll()}
          />
        </div>
      </div>
    );
  }

  const role = overview.role;
  const canMutateBooking = role === 'founder';
  const selectedBooking = detail?.booking ?? null;
  const reschedSlots = reschedDate && slotAvail ? slotAvail.slotsByDate[reschedDate] ?? [] : [];

  const sectionTitles: Record<AdminSectionTab, string> = {
    overview: 'Dashboard Overview',
    bookings: `Consultation Bookings (${bookings.length})`,
    availability: 'Availability & Scheduling Rules',
    courses: 'Free Course Management',
    pages: 'Website Pages & Content',
    account: 'Founder Profile',
  };

  return (
    <AdminShellLayout
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      searchQuery={searchText}
      onSearchChange={setSearchText}
      onSearchSubmit={(val) => {
        handleSelectTab('bookings');
        void loadList(accessToken, { search: val });
      }}
      onRefresh={() => void loadAll()}
      onSignOut={signOut}
      founderEmail={courseLibrary?.founderAccount?.email || user?.email || 'admin@bfb.com'}
      bookingsAlertCount={
        overview.kpis.pendingPayment +
        overview.kpis.refundRequired +
        (overview.kpis.pendingClientRescheduleApprovals ?? 0)
      }
      coursesAlertCount={courseLibrary && !courseLibrary.schemaReady ? 1 : 0}
      alerts={alerts}
      notifications={overview.notifications ?? []}
      unreadNotificationCount={overview.unreadNotificationCount ?? 0}
      onClickNotification={(n) => void handleClickNotification(n)}
      onMarkAllNotificationsRead={() => void handleMarkAllNotificationsRead()}
      onJumpToAlert={(alert) => {
        if (alert.id === 'refund-required') {
          openBookingsWithFilter('refund_required');
        } else if (alert.id === 'pending-holds') {
          openBookingsWithFilter('pending_payment');
        } else if (alert.id === 'pending-reschedules') {
          openBookingsWithFilter('upcoming');
        } else {
          handleSelectTab(alert.targetTab);
        }
      }}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className={styles.headerRow} style={{ marginBottom: '20px' }}>
        <div>
          <div className="eyebrow">Founder Console</div>
          <h1 className="page-title" style={{ marginBottom: '4px', fontSize: 'var(--text-h2)' }}>
            {sectionTitles[activeTab]}
          </h1>
        </div>
      </div>

      {activeTab === 'overview' ? (
        <AdminOverviewPanel
          overview={overview}
          bookings={bookings}
          availabilityData={availabilityData}
          courseLibrary={courseLibrary}
          alerts={alerts}
          onNavigateTab={handleSelectTab}
          onOpenBookingsFilter={openBookingsWithFilter}
          onInspectBooking={(id) => {
            handleSelectTab('bookings');
            handleSelectBooking(id);
          }}
          onFilterDate={(dateIso) => {
            setDateFrom(dateIso);
            setDateTo(dateIso);
            setStatusFilter('all');
            setSelectedId(null);
            handleSelectTab('bookings');
            void loadList(accessToken, { dateFrom: dateIso, dateTo: dateIso, statusFilter: 'all' });
          }}
        />
      ) : activeTab === 'bookings' ? (
        <div>
          <div className={styles.statusChipsRow} role="group" aria-label="Quick status filters">
            {[
              { id: 'all', label: `All (${overview.kpis.total})`, tone: 'neutral' as const },
              { id: 'pending_payment', label: `Pending hold (${overview.kpis.pendingPayment})`, tone: 'warn' as const },
              { id: 'upcoming', label: `Upcoming / Confirmed (${overview.kpis.upcoming})`, tone: 'neutral' as const },
              { id: 'refund_required', label: `Refund required (${overview.kpis.refundRequired})`, tone: 'danger' as const },
              { id: 'completed', label: `Completed (${overview.kpis.completed})`, tone: 'neutral' as const },
              { id: 'cancelled', label: `Cancelled (${overview.kpis.cancelled})`, tone: 'neutral' as const },
            ].map((chip) => {
              const isChipActive = statusFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isChipActive}
                  className={[
                    styles.statusChip,
                    isChipActive ? styles.statusChipActive : '',
                    !isChipActive && chip.tone === 'danger' && overview.kpis.refundRequired > 0
                      ? styles.statusChipDanger
                      : '',
                    !isChipActive && chip.tone === 'warn' && overview.kpis.pendingPayment > 0
                      ? styles.statusChipWarn
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    setStatusFilter(chip.id);
                    setSelectedId(null);
                    void loadList(accessToken, { statusFilter: chip.id });
                  }}
                >
                  {chip.label}
                </button>
              );
            })}

            {(statusFilter !== 'all' || searchText || dateFrom || dateTo) ? (
              <button
                type="button"
                className={styles.statusChip}
                onClick={() => {
                  setStatusFilter('all');
                  setSearchText('');
                  setDateFrom('');
                  setDateTo('');
                  setSelectedId(null);
                  void loadList(accessToken, { statusFilter: 'all', search: '', dateFrom: '', dateTo: '' });
                }}
              >
                Clear filters
              </button>
            ) : null}
          </div>

          <form
            className={styles.filterBar}
            onSubmit={(e) => {
              e.preventDefault();
              void loadList(accessToken);
            }}
          >
            <div>
              <label className={styles.filterLabel} htmlFor="adminBookSearch">
                Search reference, name, email, or topic
              </label>
              <input
                id="adminBookSearch"
                type="search"
                className={styles.filterControl}
                placeholder="e.g., BFB-2026... or visitor@..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>

            <div>
              <label className={styles.filterLabel} htmlFor="adminBookStatus">
                Status
              </label>
              <select
                id="adminBookStatus"
                className={styles.filterControl}
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setStatusFilter(next);
                  void loadList(accessToken, { statusFilter: next });
                }}
              >
                <option value="all">All statuses</option>
                <option value="upcoming">Upcoming (Confirmed + Rescheduled)</option>
                <option value="pending_payment">Pending hold</option>
                <option value="confirmed">Confirmed</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="refund_required">Refund required</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div className={styles.filterActions}>
              <Button
                variant="secondary"
                type="button"
                onClick={() => setShowDateFilter((v) => !v)}
              >
                {showDateFilter || dateFrom || dateTo ? 'Hide dates' : 'Date range'}
              </Button>
              <Button variant="primary" type="submit" disabled={listLoading}>
                {listLoading ? 'Loading...' : 'Apply'}
              </Button>
            </div>

            {showDateFilter || dateFrom || dateTo ? (
              <div className={styles.filterDateRow}>
                <div>
                  <label className={styles.filterLabel} htmlFor="adminDateFrom">
                    From date
                  </label>
                  <input
                    id="adminDateFrom"
                    type="date"
                    className={styles.filterControl}
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>

                <div>
                  <label className={styles.filterLabel} htmlFor="adminDateTo">
                    To date
                  </label>
                  <input
                    id="adminDateTo"
                    type="date"
                    className={styles.filterControl}
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
              </div>
            ) : null}
          </form>

          {feedbackError && !selectedId ? (
            <p className={styles.errorMsg} role="alert">
              {feedbackError}
            </p>
          ) : null}

          <div className={styles.workspace}>
            <div className={styles.listCol}>
              {listLoading && bookings.length === 0 ? (
                <SectionFeedback mode="loading" message="Loading bookings..." />
              ) : bookings.length === 0 ? (
                <SectionFeedback
                  mode="empty"
                  message="No consultation bookings match the current filter."
                />
              ) : (
                bookings.map((b) => {
                  const tone = getBookingStatusTone(b.status);
                  const accentClass =
                    tone === 'brand'
                      ? styles.cardAccentDanger
                      : tone === 'amber'
                        ? styles.cardAccentWarn
                        : styles.cardAccentSuccess;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`${styles.bookingCard} ${accentClass} ${
                        selectedId === b.id ? styles.bookingCardSelected : ''
                      }`}
                      onClick={() => handleSelectBooking(b.id)}
                    >
                      <div className={styles.cardTop}>
                        <div>
                          <div className={styles.refCode}>{b.visitorName}</div>
                          <div className={styles.subLine}>
                            {formatBookingDate(b.bookingDate, false)} · {b.slotLabel} ·{' '}
                            <code>{b.referenceCode}</code>
                          </div>
                        </div>
                        <StatusPill
                          label={b.status.replace('_', ' ')}
                          tone={tone}
                        />
                      </div>
                      <div className={styles.metaBadgeRow}>
                        <span>{b.topic}</span>
                        <span>·</span>
                        <span>{b.feeDisplay} ({b.paymentStatus.replace('_', ' ')})</span>
                        {b.pendingRescheduleRequest ? (
                          <>
                            <span>·</span>
                            <span style={{ color: 'var(--color-amber)', fontWeight: 700 }}>
                              {b.pendingRescheduleRequest.initiatedBy === 'user'
                                ? 'Client requested new slot'
                                : 'Awaiting client reply'}
                            </span>
                          </>
                        ) : null}
                        {b.refundInfo ? (
                          <>
                            <span>·</span>
                            <span style={{ color: b.refundInfo.status === 'refunded' ? 'var(--color-success)' : '#ff8a96', fontWeight: 700 }}>
                              {b.refundInfo.status === 'refunded'
                                ? `Refunded ${b.refundInfo.amountDisplay}`
                                : `Refund pending ${b.refundInfo.amountDisplay}`}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {selectedId ? (
              <div
                className={styles.mobileSheetBackdrop}
                aria-hidden="true"
                onClick={() => setSelectedId(null)}
              />
            ) : null}

            <aside
              className={`${styles.detailCard} ${!selectedId ? styles.hideDetailEmptyOnMobile : ''}`}
              aria-label="Selected booking details"
            >
              {selectedId ? (
                <button
                  type="button"
                  className={styles.mobileBackBtn}
                  onClick={() => setSelectedId(null)}
                >
                  ✕ Close details
                </button>
              ) : null}
              {!selectedId ? (
                <SectionFeedback
                  mode="empty"
                  message="Select any booking from the list to inspect details, history, and status actions."
                />
              ) : detailLoading || !selectedBooking ? (
                <SectionFeedback mode="loading" message="Loading booking details..." />
              ) : (
                <div>
                  <div className={styles.cardTop}>
                    <div>
                      <div className="eyebrow">Booking #{selectedBooking.id}</div>
                      <h2 style={{ margin: '4px 0 0', fontSize: 'var(--text-h3)' }}>
                        {selectedBooking.referenceCode}
                      </h2>
                    </div>
                    <StatusPill
                      label={selectedBooking.status.replace('_', ' ')}
                      tone={getBookingStatusTone(selectedBooking.status)}
                    />
                  </div>

                  {feedbackError ? (
                    <p className={styles.errorMsg} role="alert">
                      {feedbackError}
                    </p>
                  ) : null}
                  {feedbackSuccess ? (
                    <p className={styles.successMsg} role="status">
                      {feedbackSuccess}
                    </p>
                  ) : null}

                  <div className={styles.summaryTiles}>
                    <div className={styles.summaryTile}>
                      <div className={styles.summaryLabel}>Session</div>
                      <div className={styles.summaryPrimary}>
                        {formatBookingDate(selectedBooking.bookingDate, true)}
                      </div>
                      <div className={styles.summarySecondary}>
                        {selectedBooking.slotLabel} (IST) · {selectedBooking.topic}
                      </div>
                    </div>

                    <div className={styles.summaryTile}>
                      <div className={styles.summaryLabel}>Client</div>
                      <div className={styles.summaryPrimary}>{selectedBooking.visitorName}</div>
                      <div className={styles.summarySecondary}>{selectedBooking.visitorEmail}</div>
                    </div>

                    <div className={styles.summaryTile}>
                      <div className={styles.summaryLabel}>Payment &amp; Reschedules</div>
                      <div className={styles.summaryPrimary}>
                        {selectedBooking.feeDisplay} · {selectedBooking.paymentStatus.replace('_', ' ')}
                      </div>
                      <div className={styles.summarySecondary}>
                        {selectedBooking.paymentProvider} · Reschedules {selectedBooking.rescheduleCount}/2
                      </div>
                    </div>
                  </div>

                  {selectedBooking.challenge ||
                  selectedBooking.goal ||
                  selectedBooking.referenceUrl ||
                  selectedBooking.cancellationReason ? (
                    <details
                      className={styles.collapseBox}
                      open={Boolean(selectedBooking.cancellationReason)}
                      style={{ marginTop: 0, marginBottom: '14px' }}
                    >
                      <summary className={styles.collapseSummary}>
                        <span>Client brief &amp; context</span>
                        <span className={styles.collapseHint}>Challenge, goal &amp; links</span>
                      </summary>
                      <div className={`${styles.collapseBody} ${styles.kvGrid}`}>
                        {selectedBooking.challenge ? (
                          <span>
                            <strong>Challenge:</strong> {selectedBooking.challenge}
                          </span>
                        ) : null}
                        {selectedBooking.goal ? (
                          <span>
                            <strong>Goal:</strong> {selectedBooking.goal}
                          </span>
                        ) : null}
                        {selectedBooking.referenceUrl ? (
                          <span>
                            <strong>Reference:</strong> {selectedBooking.referenceUrl}
                          </span>
                        ) : null}
                        {selectedBooking.cancellationReason ? (
                          <span>
                            <strong>Cancellation reason:</strong> {selectedBooking.cancellationReason}
                          </span>
                        ) : null}
                      </div>
                    </details>
                  ) : null}

                  {selectedBooking.refundInfo ? (
                    <div
                      className={styles.actionBox}
                      style={{
                        marginBottom: '14px',
                        borderColor:
                          selectedBooking.refundInfo.status === 'refunded'
                            ? 'rgba(117, 214, 165, 0.35)'
                            : 'rgba(230, 18, 42, 0.45)',
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                        Refund Reflection · {selectedBooking.refundInfo.amountDisplay}
                      </div>
                      <p className={styles.subLine} style={{ margin: '0 0 8px' }}>
                        Status:{' '}
                        <strong>
                          {selectedBooking.refundInfo.status === 'refunded'
                            ? `Refunded (${selectedBooking.refundInfo.provider} mode)`
                            : 'Pending Razorpay transfer'}
                        </strong>
                        {selectedBooking.refundInfo.providerRefundId
                          ? ` · Ref: ${selectedBooking.refundInfo.providerRefundId}`
                          : ''}
                      </p>
                      {selectedBooking.refundInfo.status === 'refund_pending' && canMutateBooking ? (
                        <Button
                          variant="primary"
                          disabled={busy}
                          onClick={() => void handleMarkRefundCompleted(selectedBooking.id)}
                        >
                          {busy ? 'Updating...' : 'Mark Razorpay refund completed'}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  {selectedBooking.pendingRescheduleRequest ? (
                    <div
                      className={styles.actionBox}
                      style={{
                        marginBottom: '14px',
                        borderColor: 'var(--color-amber-border)',
                      }}
                    >
                      <div style={{ fontWeight: 700, color: 'var(--color-amber)', marginBottom: '6px' }}>
                        {selectedBooking.pendingRescheduleRequest.initiatedBy === 'user'
                          ? 'Client Reschedule Request (Awaiting Founder Approval)'
                          : 'Founder Reschedule Proposal (Awaiting Client Consent)'}
                      </div>
                      <p className={styles.subLine} style={{ margin: '0 0 8px' }}>
                        Proposed slot:{' '}
                        <strong>
                          {selectedBooking.pendingRescheduleRequest.proposedDateLabel} ·{' '}
                          {selectedBooking.pendingRescheduleRequest.proposedSlotLabel} (IST)
                        </strong>
                        {selectedBooking.pendingRescheduleRequest.reason
                          ? ` — "${selectedBooking.pendingRescheduleRequest.reason}"`
                          : ''}
                      </p>
                      {canMutateBooking ? (
                        <div className={styles.actionRow}>
                          {selectedBooking.pendingRescheduleRequest.initiatedBy === 'user' ? (
                            <Button
                              variant="primary"
                              disabled={busy}
                              onClick={() =>
                                void handleAcceptClientReschedule(
                                  selectedBooking.id,
                                  selectedBooking.pendingRescheduleRequest!.id
                                )
                              }
                            >
                              {busy ? 'Confirming...' : "Approve client's slot"}
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              disabled={busy}
                              onClick={() => void handleWithdrawAdminReschedule(selectedBooking.id)}
                            >
                              {busy ? 'Withdrawing...' : 'Withdraw proposal'}
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => void openRescheduleBox()}
                          >
                            Propose another time
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className={styles.detailSection}>
                    <h3 className={styles.detailHeading}>Booking actions</h3>
                    {!canMutateBooking ? (
                      <p className={styles.subLine}>
                        Founder privileges are required to modify consultation booking states.
                      </p>
                    ) : null}

                    <div className={styles.actionRow}>
                      {selectedBooking.status === 'pending_payment' ? (
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() => {
                            setActionMode(actionMode === 'confirm' ? null : 'confirm');
                            setActionNote('');
                          }}
                        >
                          Confirm hold
                        </Button>
                      ) : null}

                      {selectedBooking.status === 'confirmed' ||
                      selectedBooking.status === 'rescheduled' ? (
                        <>
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => void openRescheduleBox()}
                          >
                            Propose reschedule
                          </Button>
                          <Button
                            variant="primary"
                            disabled={busy}
                            onClick={() => {
                              setActionMode(actionMode === 'complete' ? null : 'complete');
                              setActionNote('');
                            }}
                          >
                            Mark completed
                          </Button>
                        </>
                      ) : null}

                      {selectedBooking.status === 'pending_payment' ||
                      selectedBooking.status === 'confirmed' ||
                      selectedBooking.status === 'rescheduled' ? (
                        <Button
                          variant="quiet"
                          disabled={busy}
                          onClick={() => {
                            setActionMode(actionMode === 'cancel' ? null : 'cancel');
                            setCancelReason('');
                          }}
                        >
                          Cancel booking
                        </Button>
                      ) : null}
                    </div>

                    {actionMode === 'confirm' ? (
                      <div className={styles.actionBox}>
                        <FormField id="admConfirmNote" label="Confirmation note" optional>
                          {(props) => (
                            <input
                              {...props}
                              type="text"
                              maxLength={500}
                              value={actionNote}
                              onChange={(e) => setActionNote(e.target.value)}
                            />
                          )}
                        </FormField>
                        <Button
                          variant="primary"
                          disabled={busy}
                          onClick={() => void handleConfirmHold(selectedBooking.id)}
                        >
                          {busy ? 'Confirming...' : 'Confirm pending booking'}
                        </Button>
                      </div>
                    ) : null}

                    {actionMode === 'reschedule' ? (
                      <div className={styles.actionBox}>
                        <p className={styles.subLine} style={{ margin: '0 0 10px' }}>
                          Sending a reschedule proposal notifies the client so they can accept,
                          suggest a different time, or decline for a full refund.
                        </p>
                        <FormField id="admReschedDate" label="Proposed date">
                          {(props) => (
                            <input
                              {...props}
                              type="date"
                              min={slotAvail?.dateBounds.min}
                              max={slotAvail?.dateBounds.max}
                              disabled={slotAvailLoading}
                              value={reschedDate}
                              onChange={(e) => {
                                setReschedDate(e.target.value);
                                setReschedSlot('');
                              }}
                            />
                          )}
                        </FormField>

                        <TimeSlotSelector
                          heading="Open slots (IST)"
                          hintText="Choose proposed slot"
                          slots={reschedSlots}
                          selectedSlot={reschedSlot}
                          loading={slotAvailLoading}
                          disabled={!reschedDate || slotAvailLoading}
                          uiCopy={settings.uiCopy}
                          onSelect={setReschedSlot}
                        />

                        <FormField id="admReschedNote" label="Message for client" optional>
                          {(props) => (
                            <input
                              {...props}
                              type="text"
                              maxLength={500}
                              placeholder="Optional reason for moving the slot"
                              value={actionNote}
                              onChange={(e) => setActionNote(e.target.value)}
                            />
                          )}
                        </FormField>

                        <div className={styles.actionRow}>
                          <Button
                            variant="primary"
                            disabled={busy || !reschedDate || !reschedSlot}
                            onClick={() => void handleRescheduleSubmit(selectedBooking.id)}
                          >
                            {busy ? 'Sending proposal...' : 'Send reschedule proposal'}
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => setActionMode(null)}
                          >
                            Close
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {actionMode === 'cancel' ? (
                      <div className={styles.actionBox}>
                        <p className={styles.subLine} style={{ marginBottom: '12px' }}>
                          Demo/unpaid bookings transition to cancelled and free the slot immediately.
                          Captured Razorpay payments transition to refund_required.
                        </p>
                        <FormField id="admCancelReason" label="Cancellation reason" optional>
                          {(props) => (
                            <input
                              {...props}
                              type="text"
                              maxLength={500}
                              placeholder="Reason shown to visitor"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                            />
                          )}
                        </FormField>
                        <div className={styles.actionRow}>
                          <Button
                            variant="primary"
                            disabled={busy}
                            onClick={() => void handleCancelSubmit(selectedBooking.id)}
                          >
                            {busy ? 'Cancelling...' : 'Confirm cancellation'}
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={busy}
                            onClick={() => setActionMode(null)}
                          >
                            Keep booking
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {actionMode === 'complete' ? (
                      <div className={styles.actionBox}>
                        <FormField id="admCompleteNote" label="Session completion note" optional>
                          {(props) => (
                            <input
                              {...props}
                              type="text"
                              maxLength={500}
                              value={actionNote}
                              onChange={(e) => setActionNote(e.target.value)}
                            />
                          )}
                        </FormField>
                        <Button
                          variant="primary"
                          disabled={busy}
                          onClick={() => void handleCompleteSubmit(selectedBooking.id)}
                        >
                          {busy ? 'Saving...' : 'Confirm completion'}
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  <details className={styles.collapseBox}>
                    <summary className={styles.collapseSummary}>
                      <span>Private admin notes</span>
                      <span className={styles.collapseHint}>
                        {adminNotesDraft ? 'Saved' : 'Optional · internal only'}
                      </span>
                    </summary>
                    <form
                      className={styles.collapseBody}
                      onSubmit={(e) => void handleSaveAdminNote(e, selectedBooking.id)}
                    >
                      <FormField
                        id="admPrivateNote"
                        label="Internal note (never shown to client)"
                        isTextarea
                      >
                        {(props) => (
                          <textarea
                            {...props}
                            maxLength={2000}
                            value={adminNotesDraft}
                            onChange={(e) => setAdminNotesDraft(e.target.value)}
                          />
                        )}
                      </FormField>
                      <Button variant="secondary" type="submit" disabled={busy}>
                        Save private note
                      </Button>
                    </form>
                  </details>

                  <details className={styles.collapseBox}>
                    <summary className={styles.collapseSummary}>
                      <span>Booking history ({detail?.events.length ?? 0})</span>
                      <span className={styles.collapseHint}>Audit timeline</span>
                    </summary>
                    <div className={`${styles.collapseBody} ${styles.eventList}`}>
                      {(detail?.events ?? []).length === 0 ? (
                        <p className={styles.subLine}>No lifecycle events recorded yet.</p>
                      ) : (
                        detail!.events.map((ev) => (
                          <div key={ev.id} className={styles.eventItem}>
                            <div>
                              <strong>{ev.eventType.replace(/_/g, ' ')}</strong> ({ev.actorType}) ·{' '}
                              {new Date(ev.createdAt).toLocaleString('en-IN')}
                            </div>
                            {ev.note ? <div style={{ marginTop: '3px' }}>{ev.note}</div> : null}
                          </div>
                        ))
                      )}
                    </div>
                  </details>
                </div>
              )}
            </aside>
          </div>
        </div>
      ) : activeTab === 'availability' ? (
        availabilityData ? (
          <AdminAvailabilityPanel
            accessToken={accessToken}
            role={role}
            data={availabilityData}
            onRefresh={async () => {
              const refreshed = await fetchAdminAvailability(accessToken);
              setAvailabilityData(refreshed);
              showToast('success', 'Availability and consultation settings synced.');
            }}
          />
        ) : (
          <SectionFeedback mode="loading" message="Loading availability settings..." />
        )
      ) : activeTab === 'courses' ? (
        courseLibrary ? (
          <AdminCourseManagerPanel
            accessToken={accessToken}
            library={courseLibrary}
            onNotify={showToast}
            onInvalidatePublicCourses={invalidateCoursesCache}
            onRefresh={async () => {
              const refreshed = await fetchAdminCourseLibrary(accessToken);
              setCourseLibrary(refreshed);
            }}
          />
        ) : (
          <SectionFeedback
            mode="error"
            message="Course administration service (admin-courses) is not reachable or requires deployment."
            retryLabel="Retry"
            onRetry={async () => {
              const refreshed = await fetchAdminCourseLibrary(accessToken);
              setCourseLibrary(refreshed);
            }}
          />
        )
      ) : activeTab === 'pages' ? (
        cmsData ? (
          <AdminWebsiteCmsPanel
            accessToken={accessToken}
            cmsData={cmsData}
            onNotify={showToast}
            onInvalidatePublicSite={invalidateAllPublicCaches}
            onRefresh={async () => {
              const refreshed = await fetchAllAdminCmsData(accessToken);
              setCmsData(refreshed);
            }}
          />
        ) : (
          <SectionFeedback
            mode="error"
            message="Website CMS service (admin-cms) could not load content."
            retryLabel="Retry"
            onRetry={async () => {
              const refreshed = await fetchAllAdminCmsData(accessToken);
              setCmsData(refreshed);
            }}
          />
        )
      ) : (
        <AdminFounderAccountPanel
          founderAccount={courseLibrary?.founderAccount ?? null}
          sessionEmail={user?.email ?? null}
          onSignOut={signOut}
        />
      )}
    </AdminShellLayout>
  );
}
