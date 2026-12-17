import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabaseClient';
import {
  deleteLearnerAccount,
  updateLearnerProfile,
  type LearnerProfile,
} from '../../services/lmsService';
import { useAuth } from '../../state/AuthContext';
import { Button } from '../ui/Button';
import { FormField } from '../ui/FormField';
import { EmailOtpForm } from './EmailOtpForm';
import styles from './AccountSettingsPanel.module.css';

interface AccountSettingsPanelProps {
  profile: LearnerProfile;
}

export function AccountSettingsPanel({ profile }: AccountSettingsPanelProps) {
  const { session, refreshDashboard, signOut, closeLoginModal } = useAuth();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [contactPhone, setContactPhone] = useState(profile.contactPhone);
  const [contactNote, setContactNote] = useState(profile.contactNote);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [showDeleteFlow, setShowDeleteFlow] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setContactPhone(profile.contactPhone);
    setContactNote(profile.contactNote);
  }, [profile]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!session?.access_token) return;
    setSaving(true);
    setSaveFeedback(null);
    setSaveError(null);
    try {
      await updateLearnerProfile(session.access_token, {
        displayName,
        contactPhone,
        contactNote,
      });
      await refreshDashboard();
      setSaveFeedback('Profile details saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifiedDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { data } = await supabase.auth.getSession();
      const freshToken = data.session?.access_token;
      if (!freshToken) {
        throw new Error('Could not obtain a fresh verification token. Please try again.');
      }

      await deleteLearnerAccount(freshToken, deleteReason);
      await signOut().catch(() => undefined);
      closeLoginModal();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Account deletion could not be completed.'
      );
      setDeleting(false);
    }
  };

  return (
    <div className={styles.root}>
      <section className={styles.card} aria-labelledby="profile-settings-title">
        <h3 id="profile-settings-title" className={styles.heading}>
          Personal details
        </h3>
        <p className={styles.desc}>
          <strong>{profile.email}</strong> · Auto-logout after 2h inactivity (24h max)
        </p>

        <form onSubmit={(e) => void handleSaveProfile(e)}>
          <FormField id="profileDisplayName" label="Display name">
            {(props) => (
              <input
                {...props}
                type="text"
                maxLength={120}
                placeholder="Enter your full name"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (saveFeedback) setSaveFeedback(null);
                }}
              />
            )}
          </FormField>

          <FormField id="profileContactPhone" label="Phone number" optional>
            {(props) => (
              <input
                {...props}
                type="tel"
                maxLength={40}
                placeholder="+91 98765 43210"
                value={contactPhone}
                onChange={(e) => {
                  setContactPhone(e.target.value);
                  if (saveFeedback) setSaveFeedback(null);
                }}
              />
            )}
          </FormField>

          <FormField id="profileContactNote" label="Consultation focus" optional>
            {(props) => (
              <input
                {...props}
                type="text"
                maxLength={300}
                placeholder="e.g., Designing or launching my app"
                value={contactNote}
                onChange={(e) => {
                  setContactNote(e.target.value);
                  if (saveFeedback) setSaveFeedback(null);
                }}
              />
            )}
          </FormField>

          <Button variant="primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save profile'}
          </Button>

          {saveFeedback ? (
            <p className={styles.feedback} role="status">
              {saveFeedback}
            </p>
          ) : null}
          {saveError ? (
            <p className={styles.errorText} role="alert">
              {saveError}
            </p>
          ) : null}
        </form>
      </section>

      <section
        className={`${styles.card} ${styles.dangerCard}`}
        aria-labelledby="delete-account-title"
      >
        <h3 id="delete-account-title" className={styles.heading}>
          Delete account
        </h3>
        <p className={styles.desc}>
          Permanently remove your profile and sign-in access (requires 6-digit email verification).
        </p>

        {!showDeleteFlow ? (
          <button
            type="button"
            className={styles.dangerBtn}
            onClick={() => {
              setDeleteError(null);
              setShowDeleteFlow(true);
            }}
          >
            Delete account
          </button>
        ) : (
          <div>
            <ul className={styles.retentionList}>
              <li>
                <strong>Deleted immediately:</strong> profile, contact details, and login account.
              </li>
              <li>
                <strong>Anonymised:</strong> booking records retain only reference ID, slot, fee,
                and status; active bookings are cancelled.
              </li>
            </ul>
            <FormField id="deleteAccountReason" label="Reason for leaving" optional>
              {(props) => (
                <input
                  {...props}
                  type="text"
                  maxLength={500}
                  placeholder="Optional feedback"
                  value={deleteReason}
                  disabled={deleting}
                  onChange={(e) => setDeleteReason(e.target.value)}
                />
              )}
            </FormField>

            <EmailOtpForm
              initialEmail={profile.email}
              lockEmail
              shouldCreateUser={false}
              submitAsDiv
              inlineSurface
              heading="Verify via email OTP to delete account"
              lead="Request a fresh 6-digit code sent to your account email ID. Once verified, deletion runs immediately and cannot be undone."
              sendLabel="Send deletion verification code"
              verifyLabel={deleting ? 'Deleting account...' : 'Verify & permanently delete account'}
              onVerified={handleVerifiedDelete}
            />

            {deleteError ? (
              <p className={styles.errorText} role="alert">
                {deleteError}
              </p>
            ) : null}

            <div className={styles.actions}>
              <Button
                variant="secondary"
                type="button"
                disabled={deleting}
                onClick={() => setShowDeleteFlow(false)}
              >
                Keep my account
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
