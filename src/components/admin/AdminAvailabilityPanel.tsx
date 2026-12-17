import { useEffect, useState, type FormEvent } from 'react';
import {
  adminDeleteAvailabilityOverride,
  adminToggleAvailabilityRule,
  adminUpdateConsultationSettings,
  adminUpsertAvailabilityOverride,
  adminUpsertAvailabilityRule,
  type AdminAvailabilityResponse,
  type AdminRole,
} from '../../services/adminBookingService';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import styles from './AdminAvailabilityPanel.module.css';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatSqlTimeLabel(slotTime: string): string {
  const [hStr, mStr] = slotTime.split(':');
  const h = Number(hStr ?? 0);
  const m = Number(mStr ?? 0);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

interface AdminAvailabilityPanelProps {
  accessToken: string;
  role: AdminRole;
  data: AdminAvailabilityResponse;
  onRefresh: () => Promise<void>;
}

export function AdminAvailabilityPanel({
  accessToken,
  role,
  data,
  onRefresh,
}: AdminAvailabilityPanelProps) {
  const [sectionTab, setSectionTab] = useState<'weekly' | 'overrides' | 'policy'>('weekly');
  const [selectedWeekday, setSelectedWeekday] = useState(1);
  const [newSlotTime, setNewSlotTime] = useState('18:00');
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideSlot, setOverrideSlot] = useState('');
  const [overrideBlocked, setOverrideBlocked] = useState(true);
  const [overrideReason, setOverrideReason] = useState('');

  const [windowDays, setWindowDays] = useState(String(data.settings.booking_window_days));
  const [durationMins, setDurationMins] = useState(String(data.settings.slot_duration_minutes));
  const [holdMins, setHoldMins] = useState(String(data.settings.hold_minutes));
  const [cutoffHours, setCutoffHours] = useState(String(data.settings.cancellation_cutoff_hours));
  const [maxReschedules, setMaxReschedules] = useState(
    String(data.settings.max_reschedules_per_booking)
  );
  const [feePaise, setFeePaise] = useState(String(data.settings.fee_paise));

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setWindowDays(String(data.settings.booking_window_days));
    setDurationMins(String(data.settings.slot_duration_minutes));
    setHoldMins(String(data.settings.hold_minutes));
    setCutoffHours(String(data.settings.cancellation_cutoff_hours));
    setMaxReschedules(String(data.settings.max_reschedules_per_booking));
    setFeePaise(String(data.settings.fee_paise));
  }, [data.settings]);

  const canEditSchedule = role === 'founder';
  const isFounder = role === 'founder';

  const dayRules = data.rules.filter((r) => r.weekday === selectedWeekday);

  const handleToggle = async (ruleId: number, patch: { isActive?: boolean; isPopular?: boolean }) => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await adminToggleAvailabilityRule(accessToken, ruleId, patch);
      await onRefresh();
      setSuccessMsg('Weekly slot rule updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddRule = async (event: FormEvent) => {
    event.preventDefault();
    if (!newSlotTime) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await adminUpsertAvailabilityRule(accessToken, {
        weekday: selectedWeekday,
        slotTime: newSlotTime,
        isActive: true,
        isPopular: false,
      });
      await onRefresh();
      setSuccessMsg(`Slot saved for ${WEEKDAY_NAMES[selectedWeekday]}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save weekly rule.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddOverride = async (event: FormEvent) => {
    event.preventDefault();
    if (!overrideDate) {
      setErrorMsg('Choose an override date first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await adminUpsertAvailabilityOverride(accessToken, {
        overrideDate,
        slotTime: overrideSlot.trim() || undefined,
        isBlocked: overrideBlocked,
        reason: overrideReason.trim(),
      });
      setOverrideReason('');
      await onRefresh();
      setSuccessMsg('Date/slot override saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save override.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteOverride = async (overrideId: number) => {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await adminDeleteAvailabilityOverride(accessToken, overrideId);
      await onRefresh();
      setSuccessMsg('Override removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete override.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await adminUpdateConsultationSettings(accessToken, {
        bookingWindowDays: Number(windowDays),
        slotDurationMinutes: Number(durationMins),
        holdMinutes: Number(holdMins),
        cancellationCutoffHours: Number(cutoffHours),
        maxReschedulesPerBooking: Number(maxReschedules),
        feePaise: Number(feePaise),
      });
      await onRefresh();
      setSuccessMsg('Consultation policy settings saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update consultation settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.root}>
      {errorMsg ? (
        <p className={styles.feedbackError} role="alert">
          {errorMsg}
        </p>
      ) : null}
      {successMsg ? (
        <p className={styles.feedbackSuccess} role="status">
          {successMsg}
        </p>
      ) : null}

      <div className={styles.weekdayTabs} role="tablist" aria-label="Availability sections">
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'weekly'}
          className={`${styles.dayBtn} ${sectionTab === 'weekly' ? styles.dayBtnActive : ''}`}
          onClick={() => setSectionTab('weekly')}
        >
          Weekly Slots
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'overrides'}
          className={`${styles.dayBtn} ${sectionTab === 'overrides' ? styles.dayBtnActive : ''}`}
          onClick={() => setSectionTab('overrides')}
        >
          Date Overrides ({data.overrides.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'policy'}
          className={`${styles.dayBtn} ${sectionTab === 'policy' ? styles.dayBtnActive : ''}`}
          onClick={() => setSectionTab('policy')}
        >
          Booking Policy
        </button>
      </div>

      {sectionTab === 'weekly' ? (
      <section className={styles.card} aria-labelledby="weekly-rules-heading">
        <div className={styles.cardHead}>
          <div>
            <h2 id="weekly-rules-heading" className={styles.cardTitle}>
              Weekly recurring availability ({data.settings.timezone})
            </h2>
            <p className={styles.cardLead}>
              Active rules open slots for public booking and rescheduling.
            </p>
          </div>
        </div>

        <div className={styles.weekdayTabs} role="tablist" aria-label="Select weekday">
          {WEEKDAY_NAMES.map((label, idx) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={selectedWeekday === idx}
              className={`${styles.dayBtn} ${selectedWeekday === idx ? styles.dayBtnActive : ''}`}
              onClick={() => setSelectedWeekday(idx)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={styles.ruleList}>
          {dayRules.length === 0 ? (
            <p className={styles.muted}>No slots configured for {WEEKDAY_NAMES[selectedWeekday]}.</p>
          ) : (
            dayRules.map((rule) => (
              <div key={rule.id} className={styles.ruleRow}>
                <span className={styles.ruleTime}>{formatSqlTimeLabel(rule.slot_time)}</span>
                <div className={styles.toggleRow}>
                  <button
                    type="button"
                    disabled={busy || !canEditSchedule}
                    className={`${styles.toggleChip} ${rule.is_active ? styles.toggleChipActive : ''}`}
                    onClick={() => void handleToggle(rule.id, { isActive: !rule.is_active })}
                  >
                    {rule.is_active ? 'Active' : 'Inactive'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !canEditSchedule}
                    className={`${styles.toggleChip} ${rule.is_popular ? styles.toggleChipPopular : ''}`}
                    onClick={() => void handleToggle(rule.id, { isPopular: !rule.is_popular })}
                  >
                    {rule.is_popular ? 'Popular' : 'Standard'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={(e) => void handleAddRule(e)} className={styles.grid2}>
          <FormField id="newRuleTime" label={`Add slot for ${WEEKDAY_NAMES[selectedWeekday]}`}>
            {(props) => (
              <input
                {...props}
                type="time"
                disabled={busy || !canEditSchedule}
                value={newSlotTime}
                onChange={(e) => setNewSlotTime(e.target.value)}
              />
            )}
          </FormField>
          <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: '20px' }}>
            <Button variant="secondary" type="submit" disabled={busy || !canEditSchedule}>
              Add / enable slot
            </Button>
          </div>
        </form>
      </section>
      ) : null}

      {sectionTab === 'overrides' ? (
      <section className={styles.card} aria-labelledby="overrides-heading">
        <div className={styles.cardHead}>
          <div>
            <h2 id="overrides-heading" className={styles.cardTitle}>
              Date & slot overrides
            </h2>
            <p className={styles.cardLead}>
              Block an entire date (leave slot blank) or block/open a specific slot.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleAddOverride(e)}>
          <div className={styles.grid2}>
            <FormField id="ovDate" label="Override date">
              {(props) => (
                <input
                  {...props}
                  type="date"
                  required
                  disabled={busy || !canEditSchedule}
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="ovSlot" label="Specific time (optional)" optional>
              {(props) => (
                <input
                  {...props}
                  type="time"
                  disabled={busy || !canEditSchedule}
                  value={overrideSlot}
                  onChange={(e) => setOverrideSlot(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="ovMode" label="Override action">
              {(props) => (
                <select
                  {...props}
                  disabled={busy || !canEditSchedule}
                  value={overrideBlocked ? 'block' : 'open'}
                  onChange={(e) => setOverrideBlocked(e.target.value === 'block')}
                >
                  <option value="block">Block availability</option>
                  <option value="open">Force open slot</option>
                </select>
              )}
            </FormField>

            <FormField id="ovReason" label="Reason" optional>
              {(props) => (
                <input
                  {...props}
                  type="text"
                  maxLength={300}
                  disabled={busy || !canEditSchedule}
                  placeholder="e.g., Public holiday or travel"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                />
              )}
            </FormField>
          </div>

          <Button variant="primary" type="submit" disabled={busy || !canEditSchedule}>
            {busy ? 'Saving...' : 'Save override'}
          </Button>
        </form>

        <div className={styles.overrideList}>
          {data.overrides.length === 0 ? (
            <p className={styles.muted}>No upcoming date overrides.</p>
          ) : (
            data.overrides.map((ov) => (
              <div key={ov.id} className={styles.overrideRow}>
                <div>
                  <strong className={styles.ruleTime}>
                    {ov.override_date} · {ov.slot_time ? formatSqlTimeLabel(ov.slot_time) : 'Whole day'}
                  </strong>
                  <div className={styles.cardLead}>
                    {ov.is_blocked ? 'Blocked' : 'Forced open'}
                    {ov.reason ? ` — ${ov.reason}` : ''}
                  </div>
                </div>
                <Button
                  variant="secondary"
                  disabled={busy || !canEditSchedule}
                  onClick={() => void handleDeleteOverride(ov.id)}
                >
                  Remove
                </Button>
              </div>
            ))
          )}
        </div>
      </section>
      ) : null}

      {sectionTab === 'policy' ? (
      <section className={styles.card} aria-labelledby="policy-settings-heading">
        <div className={styles.cardHead}>
          <div>
            <h2 id="policy-settings-heading" className={styles.cardTitle}>
              Booking rules & consultation settings
            </h2>
            <p className={styles.cardLead}>
              {isFounder
                ? 'Founder-level configuration for booking window, hold expiry, cutoff hours, and fee.'
                : 'View-only for your role. Founder privileges are required to save policy settings.'}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveSettings(e)}>
          <div className={styles.grid2}>
            <FormField id="cfgWindow" label="Booking window (days)">
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={1}
                  max={60}
                  disabled={busy || !isFounder}
                  value={windowDays}
                  onChange={(e) => setWindowDays(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="cfgDuration" label="Slot duration (minutes)">
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={15}
                  max={180}
                  disabled={busy || !isFounder}
                  value={durationMins}
                  onChange={(e) => setDurationMins(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="cfgHold" label="Unpaid hold expiry (minutes)">
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={5}
                  max={60}
                  disabled={busy || !isFounder}
                  value={holdMins}
                  onChange={(e) => setHoldMins(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="cfgCutoff" label="User cancel/reschedule cutoff (hours)">
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={0}
                  max={168}
                  disabled={busy || !isFounder}
                  value={cutoffHours}
                  onChange={(e) => setCutoffHours(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="cfgMaxResched" label="Max reschedules per booking">
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={0}
                  max={10}
                  disabled={busy || !isFounder}
                  value={maxReschedules}
                  onChange={(e) => setMaxReschedules(e.target.value)}
                />
              )}
            </FormField>

            <FormField id="cfgFeePaise" label="Fee (paise, e.g. 99900 = ₹999)">
              {(props) => (
                <input
                  {...props}
                  type="number"
                  min={0}
                  disabled={busy || !isFounder}
                  value={feePaise}
                  onChange={(e) => setFeePaise(e.target.value)}
                />
              )}
            </FormField>
          </div>

          {isFounder ? (
            <Button variant="primary" type="submit" disabled={busy}>
              {busy ? 'Saving policy...' : 'Save policy settings'}
            </Button>
          ) : null}
        </form>
      </section>
      ) : null}
    </div>
  );
}
