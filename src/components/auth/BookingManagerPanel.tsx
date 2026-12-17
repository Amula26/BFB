import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAvailability,
  formatBookingDate,
  type AvailabilityResponse,
} from '../../services/bookingService';
import {
  acceptRescheduleProposal,
  cancelBooking,
  markUserNotificationsRead,
  rescheduleBooking,
  updateBookingDetails,
  withdrawRescheduleRequest,
  type LearnerBookingItem,
  type UserBookingNotification,
} from '../../services/lmsService';
import { useAuth } from '../../state/AuthContext';
import { useConsultingContent, useSiteShell } from '../../state/SiteContentContext';
import { TimeSlotSelector } from '../consulting/TimeSlotSelector';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import styles from './BookingManagerPanel.module.css';

type FilterMode = 'upcoming' | 'completed' | 'cancelled' | 'all';
type PanelMode = 'details' | 'edit' | 'reschedule' | 'cancel' | null;

interface BookingManagerPanelProps {
  bookings: LearnerBookingItem[];
  notifications?: UserBookingNotification[];
  unreadNotificationCount?: number;
  cutoffHours: number;
  maxReschedules: number;
  onCloseOverlay: () => void;
}

export function BookingManagerPanel({
  bookings,
  notifications = [],
  unreadNotificationCount: _unreadNotificationCount = 0,
  cutoffHours,
  maxReschedules,
  onCloseOverlay,
}: BookingManagerPanelProps) {
  const { session, refreshDashboard } = useAuth();
  const { settings } = useSiteShell();
  const { data: consultingData } = useConsultingContent();

  const [filter, setFilter] = useState<FilterMode>('upcoming');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>(null);

  const [editName, setEditName] = useState('');
  const [editTopic, setEditTopic] = useState('');
  const [editChallenge, setEditChallenge] = useState('');
  const [editGoal, setEditGoal] = useState('');
  const [editReference, setEditReference] = useState('');

  const [availData, setAvailData] = useState<AvailabilityResponse | null>(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [reschedNote, setReschedNote] = useState('');

  const [cancelReason, setCancelReason] = useState('');
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleRefreshBookings = async () => {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      await refreshDashboard();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh bookings.');
    } finally {
      setRefreshing(false);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'upcoming') {
      return (
        b.status === 'confirmed' ||
        b.status === 'rescheduled' ||
        b.status === 'pending_payment'
      );
    }
    if (filter === 'completed') {
      return b.status === 'completed';
    }
    if (filter === 'cancelled') {
      return (
        b.status === 'cancelled' ||
        b.status === 'expired' ||
        b.status === 'refund_required'
      );
    }
    return true;
  });

  const openPanel = async (booking: LearnerBookingItem, mode: PanelMode) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (expandedId === booking.id && panelMode === mode) {
      setExpandedId(null);
      setPanelMode(null);
      return;
    }

    setExpandedId(booking.id);
    setPanelMode(mode);

    if (mode === 'edit') {
      setEditName(booking.visitorName);
      setEditTopic(booking.topic);
      setEditChallenge(booking.challenge);
      setEditGoal(booking.goal);
      setEditReference(booking.referenceUrl ?? '');
    } else if (mode === 'reschedule') {
      setNewDate('');
      setNewSlot('');
      setReschedNote('');
      setAvailLoading(true);
      try {
        const res = await fetchAvailability();
        setAvailData(res);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load availability.');
      } finally {
        setAvailLoading(false);
      }
    } else if (mode === 'cancel') {
      setCancelReason('');
    }
  };

  const handleSaveDetails = async (event: FormEvent, bookingId: number) => {
    event.preventDefault();
    if (!session?.access_token) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateBookingDetails(session.access_token, bookingId, {
        visitorName: editName,
        topic: editTopic,
        challenge: editChallenge,
        goal: editGoal,
        referenceUrl: editReference,
      });
      await refreshDashboard();
      setSuccessMsg('Booking details updated.');
      setPanelMode('details');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save details.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReschedule = async (bookingId: number) => {
    if (!session?.access_token || !newDate || !newSlot) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await rescheduleBooking(session.access_token, bookingId, newDate, newSlot, reschedNote);
      await refreshDashboard();
      setSuccessMsg('Reschedule request sent. Founder will confirm or reply shortly.');
      setReschedNote('');
      setPanelMode('details');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reschedule request.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptProposal = async (bookingId: number, requestId: number) => {
    if (!session?.access_token) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await acceptRescheduleProposal(session.access_token, bookingId, requestId);
      await refreshDashboard();
      setSuccessMsg('New consultation time accepted and confirmed.');
      setPanelMode('details');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not accept proposed time.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdrawRequest = async (bookingId: number) => {
    if (!session?.access_token) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await withdrawRescheduleRequest(session.access_token, bookingId);
      await refreshDashboard();
      setSuccessMsg('Reschedule request withdrawn. Original slot remains confirmed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not withdraw request.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotificationsRead = async (notificationId?: number) => {
    if (!session?.access_token) return;
    await markUserNotificationsRead(session.access_token, notificationId).catch(() => undefined);
    await refreshDashboard();
  };

  const handleConfirmCancel = async (bookingId: number) => {
    if (!session?.access_token) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await cancelBooking(session.access_token, bookingId, cancelReason);
      await refreshDashboard();
      setSuccessMsg(
        res.booking.refundStatus === 'refunded'
          ? `Booking cancelled. ${res.booking.refundAmountDisplay || ''} refund reflected (Demo mode).`
          : res.booking.status === 'refund_required'
            ? `Booking cancelled and ${res.booking.refundAmountDisplay || ''} refund queued for Razorpay transfer.`
            : 'Booking cancelled and slot released.'
      );
      setPanelMode('details');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not cancel booking.');
    } finally {
      setBusy(false);
    }
  };

  const getStatusClass = (status: string) => {
    if (status === 'confirmed' || status === 'completed') return styles.statusConfirmed;
    if (status === 'rescheduled') return styles.statusRescheduled;
    if (status === 'cancelled' || status === 'refund_required' || status === 'expired') {
      return styles.statusCancelled;
    }
    return '';
  };

  const unreadNotifications = notifications.filter((n) => !n.isRead);
  const visibleNotifications = showAllUpdates
    ? notifications.slice(0, 6)
    : unreadNotifications.slice(0, 2);

  return (
    <div className={styles.root}>
      {unreadNotifications.length > 0 || showAllUpdates ? (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <strong style={{ fontSize: '12.5px', color: 'var(--color-text)' }}>
              {unreadNotifications.length > 0
                ? `${unreadNotifications.length} new update${unreadNotifications.length === 1 ? '' : 's'}`
                : 'Recent updates'}
            </strong>
            <div style={{ display: 'flex', gap: '6px' }}>
              {unreadNotifications.length > 0 ? (
                <button
                  type="button"
                  className={styles.actionBtn}
                  style={{ minHeight: '28px', padding: '0 10px', fontSize: '11.5px' }}
                  onClick={() => void handleMarkNotificationsRead()}
                >
                  Mark all read
                </button>
              ) : null}
              {notifications.length > visibleNotifications.length || showAllUpdates ? (
                <button
                  type="button"
                  className={styles.actionBtn}
                  style={{ minHeight: '28px', padding: '0 10px', fontSize: '11.5px' }}
                  onClick={() => setShowAllUpdates((v) => !v)}
                >
                  {showAllUpdates ? 'Hide history' : `All (${notifications.length})`}
                </button>
              ) : null}
            </div>
          </div>

          {visibleNotifications.map((n) => (
            <div
              key={n.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.025)',
                borderLeft: `3px solid ${
                  n.severity === 'warning'
                    ? 'var(--color-amber)'
                    : n.severity === 'danger'
                      ? 'var(--color-brand)'
                      : 'var(--color-success)'
                }`,
                opacity: n.isRead ? 0.72 : 1,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-text)' }}>
                  {n.title}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                  {n.message}
                </div>
              </div>
              {!n.isRead ? (
                <button
                  type="button"
                  className={styles.actionBtn}
                  style={{ minHeight: '28px', padding: '0 10px', fontSize: '11.5px', flexShrink: 0 }}
                  onClick={() => void handleMarkNotificationsRead(n.id)}
                >
                  Dismiss
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : notifications.length > 0 ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className={styles.actionBtn}
            style={{ minHeight: '28px', padding: '0 10px', fontSize: '11.5px', color: 'var(--color-muted)' }}
            onClick={() => setShowAllUpdates(true)}
          >
            Updates ({notifications.length})
          </button>
        </div>
      ) : null}

      <div className={styles.filterRow} role="tablist" aria-label="Filter bookings">
        {(['upcoming', 'completed', 'cancelled', 'all'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="tab"
            aria-selected={filter === mode}
            className={`${styles.filterPill} ${filter === mode ? styles.filterPillActive : ''}`}
            onClick={() => setFilter(mode)}
          >
            {mode.charAt(0).toUpperCase() + mode.slice(1)}
          </button>
        ))}
        <button
          type="button"
          className={styles.actionBtn}
          disabled={refreshing}
          onClick={() => void handleRefreshBookings()}
          style={{ marginLeft: 'auto' }}
        >
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {successMsg ? (
        <p className={styles.successText} role="status">
          {successMsg}
        </p>
      ) : null}

      {errorMsg && !expandedId ? (
        <p className={styles.errorText} role="alert">
          {errorMsg}
        </p>
      ) : null}

      {filteredBookings.length === 0 ? (
        <p className={styles.muted}>
          No {filter === 'all' ? '' : `${filter} `}bookings found.{' '}
          <Link className={styles.inlineLink} to="/consulting" onClick={onCloseOverlay}>
            Book a 1-on-1 session
          </Link>
        </p>
      ) : (
        filteredBookings.map((booking) => {
          const isOpen = expandedId === booking.id;
          const slotsForDate = newDate && availData ? availData.slotsByDate[newDate] ?? [] : [];

          return (
            <article key={booking.id} className={styles.card}>
              <div className={styles.cardTop}>
                <div>
                  <div className={styles.refCode}>
                    {formatBookingDate(booking.bookingDate, false)} · {booking.slotLabel} (IST)
                  </div>
                  <div className={styles.dateSlot}>
                    {booking.topic} · <code>{booking.referenceCode}</code>
                  </div>
                </div>

                <div className={styles.pills}>
                  <span className={`${styles.statusPill} ${getStatusClass(booking.status)}`}>
                    {booking.status.replace('_', ' ')}
                  </span>
                  <span className={styles.statusPill}>
                    {booking.feeDisplay}{' '}
                    {booking.paymentStatus === 'refunded'
                      ? 'refunded'
                      : booking.paymentStatus === 'refund_pending'
                        ? 'refund pending'
                        : booking.paymentStatus}
                  </span>
                </div>
              </div>

              {booking.pendingRescheduleRequest ? (
                <div
                  className={styles.policyNote}
                  style={{
                    borderColor: 'var(--color-amber-border)',
                    backgroundColor: 'rgba(233, 196, 106, 0.06)',
                  }}
                >
                  {booking.pendingRescheduleRequest.initiatedBy === 'admin' ? (
                    <>
                      <div style={{ fontWeight: 700, color: '#F1F1F1', marginBottom: '4px' }}>
                        New time proposed:{' '}
                        <span style={{ color: 'var(--color-amber)' }}>
                          {booking.pendingRescheduleRequest.proposedDateLabel} ·{' '}
                          {booking.pendingRescheduleRequest.proposedSlotLabel} (IST)
                        </span>
                      </div>
                      {booking.pendingRescheduleRequest.reason ? (
                        <p style={{ margin: '0 0 8px', color: 'var(--color-text-secondary)' }}>
                          &ldquo;{booking.pendingRescheduleRequest.reason}&rdquo;
                        </p>
                      ) : null}
                      <div className={styles.actions}>
                        <Button
                          variant="primary"
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleAcceptProposal(
                              booking.id,
                              booking.pendingRescheduleRequest!.id
                            )
                          }
                        >
                          {busy ? 'Confirming...' : 'Accept new time'}
                        </Button>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          disabled={busy}
                          onClick={() => void openPanel(booking, 'reschedule')}
                        >
                          Suggest another
                        </button>
                        <button
                          type="button"
                          className={`${styles.actionBtn} ${styles.actionDanger}`}
                          disabled={busy}
                          onClick={() => void openPanel(booking, 'cancel')}
                        >
                          Decline &amp; refund ({booking.feeDisplay})
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontWeight: 700, color: '#F1F1F1', marginBottom: '4px' }}>
                        Reschedule requested:{' '}
                        <span style={{ color: 'var(--color-amber)' }}>
                          {booking.pendingRescheduleRequest.proposedDateLabel} ·{' '}
                          {booking.pendingRescheduleRequest.proposedSlotLabel} (IST)
                        </span>
                      </div>
                      <p style={{ margin: '0 0 8px', color: 'var(--color-text-secondary)' }}>
                        Awaiting confirmation
                        {booking.pendingRescheduleRequest.reason
                          ? ` · "${booking.pendingRescheduleRequest.reason}"`
                          : ''}
                      </p>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={styles.actionBtn}
                          disabled={busy}
                          onClick={() => void handleWithdrawRequest(booking.id)}
                        >
                          Keep original slot
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : null}

              {booking.refundInfo ? (
                <div
                  className={styles.policyNote}
                  style={{
                    borderColor:
                      booking.refundInfo.status === 'refunded'
                        ? 'rgba(117, 214, 165, 0.35)'
                        : 'var(--color-amber-border)',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#F1F1F1' }}>
                    {booking.refundInfo.status === 'refunded'
                      ? `Refunded · ${booking.refundInfo.amountDisplay}`
                      : `Refund queued · ${booking.refundInfo.amountDisplay}`}
                  </div>
                  <div style={{ marginTop: '2px', color: 'var(--color-text-secondary)' }}>
                    {booking.refundInfo.status === 'refunded'
                      ? `Demo refund reflected${booking.refundInfo.providerRefundId ? ` (${booking.refundInfo.providerRefundId})` : ''}.`
                      : 'Pending transfer back to original Razorpay method.'}
                  </div>
                </div>
              ) : null}

              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => void openPanel(booking, 'details')}
                >
                  {isOpen && panelMode === 'details' ? 'Hide details' : 'Details'}
                </button>

                {booking.canEditDetails ? (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => void openPanel(booking, 'edit')}
                  >
                    Edit notes
                  </button>
                ) : null}

                {booking.canReschedule ? (
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => void openPanel(booking, 'reschedule')}
                  >
                    {booking.pendingRescheduleRequest?.initiatedBy === 'admin'
                      ? 'Suggest another'
                      : 'Reschedule'}
                  </button>
                ) : null}

                {booking.canCancel ? (
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.actionDanger}`}
                    onClick={() => void openPanel(booking, 'cancel')}
                  >
                    Cancel
                  </button>
                ) : null}
              </div>

              {isOpen && panelMode === 'details' ? (
                <div className={styles.panelBox}>
                  <div className={styles.detailGrid}>
                    <span>
                      <strong>Name:</strong> {booking.visitorName}
                    </span>
                    <span>
                      <strong>Email:</strong> {booking.visitorEmail}
                    </span>
                    {booking.challenge ? (
                      <span>
                        <strong>Challenge:</strong> {booking.challenge}
                      </span>
                    ) : null}
                    {booking.goal ? (
                      <span>
                        <strong>Goal:</strong> {booking.goal}
                      </span>
                    ) : null}
                    {booking.referenceUrl ? (
                      <span>
                        <strong>Link:</strong> {booking.referenceUrl}
                      </span>
                    ) : null}
                    {booking.cancellationReason ? (
                      <span>
                        <strong>Cancellation note:</strong> {booking.cancellationReason}
                      </span>
                    ) : null}
                  </div>

                  {booking.events.length > 0 ? (
                    <div className={styles.eventList}>
                      {booking.events.map((ev) => (
                        <div key={ev.id}>
                          <strong>{ev.eventType.replace('_', ' ')}</strong> ({ev.actorType}) ·{' '}
                          {new Date(ev.createdAt).toLocaleString('en-IN')} — {ev.note}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {isOpen && panelMode === 'edit' ? (
                <form
                  className={styles.panelBox}
                  onSubmit={(e) => void handleSaveDetails(e, booking.id)}
                >
                  <FormField id={`editName-${booking.id}`} label="Name">
                    {(props) => (
                      <input
                        {...props}
                        type="text"
                        required
                        maxLength={120}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    )}
                  </FormField>

                  <FormField id={`editTopic-${booking.id}`} label="Topic">
                    {(props) => (
                      <select
                        {...props}
                        value={editTopic}
                        onChange={(e) => setEditTopic(e.target.value)}
                      >
                        {(consultingData?.consultingTopics ?? [booking.topic]).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>

                  <FormField id={`editChallenge-${booking.id}`} label="Challenge" optional isTextarea>
                    {(props) => (
                      <textarea
                        {...props}
                        value={editChallenge}
                        onChange={(e) => setEditChallenge(e.target.value)}
                      />
                    )}
                  </FormField>

                  <FormField id={`editGoal-${booking.id}`} label="Goal" optional isTextarea>
                    {(props) => (
                      <textarea
                        {...props}
                        value={editGoal}
                        onChange={(e) => setEditGoal(e.target.value)}
                      />
                    )}
                  </FormField>

                  <FormField id={`editRef-${booking.id}`} label="Reference link" optional>
                    {(props) => (
                      <input
                        {...props}
                        type="url"
                        value={editReference}
                        onChange={(e) => setEditReference(e.target.value)}
                      />
                    )}
                  </FormField>

                  {errorMsg ? <p className={styles.errorText}>{errorMsg}</p> : null}

                  <div className={styles.actions}>
                    <Button variant="primary" type="submit" disabled={busy}>
                      {busy ? 'Saving...' : 'Save details'}
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      disabled={busy}
                      onClick={() => setPanelMode('details')}
                    >
                      Cancel edit
                    </Button>
                  </div>
                </form>
              ) : null}

              {isOpen && panelMode === 'reschedule' ? (
                <div className={styles.panelBox}>
                  <p className={styles.policyNote}>
                    {booking.pendingRescheduleRequest?.initiatedBy === 'admin'
                      ? 'Pick a different date and slot that fits your schedule to suggest back to the Founder.'
                      : `Send a reschedule request (${maxReschedules - booking.rescheduleCount} remaining, open up to ${cutoffHours} hours before session start). Your current slot stays held until confirmed.`}
                  </p>

                  <FormField id={`reschedDate-${booking.id}`} label="Preferred date">
                    {(props) => (
                      <input
                        {...props}
                        type="date"
                        min={availData?.dateBounds.min}
                        max={availData?.dateBounds.max}
                        disabled={availLoading}
                        value={newDate}
                        onChange={(e) => {
                          setNewDate(e.target.value);
                          setNewSlot('');
                        }}
                      />
                    )}
                  </FormField>

                  <TimeSlotSelector
                    heading="Available slots (IST)"
                    hintText="Select a preferred slot"
                    slots={slotsForDate}
                    selectedSlot={newSlot}
                    loading={availLoading}
                    disabled={!newDate || availLoading}
                    uiCopy={settings.uiCopy}
                    onSelect={setNewSlot}
                  />

                  <FormField id={`reschedReason-${booking.id}`} label="Note for founder" optional>
                    {(props) => (
                      <input
                        {...props}
                        type="text"
                        maxLength={500}
                        placeholder="Optional message about your availability"
                        value={reschedNote}
                        onChange={(e) => setReschedNote(e.target.value)}
                      />
                    )}
                  </FormField>

                  {errorMsg ? <p className={styles.errorText}>{errorMsg}</p> : null}

                  <div className={styles.actions}>
                    <Button
                      variant="primary"
                      type="button"
                      disabled={busy || !newDate || !newSlot}
                      onClick={() => void handleConfirmReschedule(booking.id)}
                    >
                      {busy ? 'Sending request...' : 'Send reschedule request'}
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      disabled={busy}
                      onClick={() => setPanelMode('details')}
                    >
                      Keep current slot
                    </Button>
                  </div>
                </div>
              ) : null}

              {isOpen && panelMode === 'cancel' ? (
                <div className={styles.panelBox}>
                  <p className={styles.policyNote}>
                    {booking.pendingRescheduleRequest?.initiatedBy === 'admin'
                      ? `Declining the proposed reschedule cancels this booking, frees the slot, and initiates a full refund of ${booking.feeDisplay} without any cutoff penalty.`
                      : `Cancelling releases this slot immediately (self-service up to ${cutoffHours} hours before session start) and reflects a full ${booking.feeDisplay} refund (Demo mode now; automated Razorpay refund when live).`}
                  </p>

                  <FormField id={`cancelReason-${booking.id}`} label="Reason (optional)" optional>
                    {(props) => (
                      <input
                        {...props}
                        type="text"
                        maxLength={500}
                        placeholder="Reason for cancelling"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                      />
                    )}
                  </FormField>

                  {errorMsg ? <p className={styles.errorText}>{errorMsg}</p> : null}

                  <div className={styles.actions}>
                    <Button
                      variant="primary"
                      type="button"
                      disabled={busy}
                      onClick={() => void handleConfirmCancel(booking.id)}
                    >
                      {busy ? 'Cancelling...' : 'Confirm cancellation'}
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      disabled={busy}
                      onClick={() => setPanelMode('details')}
                    >
                      Keep booking
                    </Button>
                  </div>
                </div>
              ) : null}
            </article>
          );
        })
      )}
    </div>
  );
}
