import { useState } from 'react';
import type { AdminFounderAccountInfo } from '../../services/adminCourseService';
import { Button } from '../ui/Button';
import styles from '../../pages/AdminBookingsPage.module.css';

interface AdminFounderAccountPanelProps {
  founderAccount: AdminFounderAccountInfo | null;
  sessionEmail: string | null;
  onSignOut: () => Promise<void>;
}

const TARGET_FOUNDER_EMAIL = 'Admin@bfb.com';

const BOOTSTRAP_SQL_TEMPLATE = `-- Run in Supabase Dashboard SQL Editor ONLY after creating Admin@bfb.com in Authentication -> Users
insert into public.admin_users (user_id, role, is_active)
select id, 'founder', true
from auth.users
where lower(email) = lower('Admin@bfb.com')
on conflict (user_id) do update
  set role = 'founder',
      is_active = true,
      updated_at = now();`;

export function AdminFounderAccountPanel({
  founderAccount,
  sessionEmail,
  onSignOut,
}: AdminFounderAccountPanelProps) {
  const [copiedSql, setCopiedSql] = useState(false);

  const activeEmail = founderAccount?.email || sessionEmail || 'Unknown';
  const matchesTargetEmail =
    activeEmail.trim().toLowerCase() === TARGET_FOUNDER_EMAIL.toLowerCase();

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(BOOTSTRAP_SQL_TEMPLATE);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // clipboard blocked fallback ignored
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className={styles.detailCard}>
        <div className="eyebrow">Profile &amp; Access</div>
        <h2 style={{ margin: '6px 0 8px', fontSize: 'var(--text-h3)' }}>
          Founder Profile
        </h2>
        <p className={styles.subLine} style={{ marginBottom: '16px' }}>
          Signed-in founder administrator profile and role security for Build From BASE.
        </p>

        <div className={styles.kvGrid}>
          <span>
            <strong>Founder Email:</strong> {activeEmail}
          </span>
          <span>
            <strong>Profile ID:</strong>{' '}
            <code>{founderAccount?.userId ?? 'Verified via JWT'}</code>
          </span>
          <span>
            <strong>Role:</strong> <code>founder</code> (active)
          </span>
          <span>
            <strong>Active Founders:</strong>{' '}
            {founderAccount?.totalActiveFounders ?? 1}
          </span>
          <span>
            <strong>Primary Login Email:</strong> <code>{TARGET_FOUNDER_EMAIL}</code>{' '}
            {matchesTargetEmail ? '· Matched' : '· Pending Supabase Auth update'}
          </span>
        </div>

        <div className={styles.actionRow}>
          <Button variant="secondary" onClick={() => void onSignOut()}>
            Sign out founder session
          </Button>
        </div>
      </div>

      <details className={styles.detailCard}>
        <summary
          style={{
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '14px',
            color: 'var(--color-text)',
            listStyle: 'none',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>Technical setup &amp; SQL reference</span>
          <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-muted)' }}>
            Credential migration ({TARGET_FOUNDER_EMAIL})
          </span>
        </summary>
        <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--color-line)' }}>
          <p className={styles.subLine} style={{ marginBottom: '12px' }}>
            For security, founder passwords are never stored in frontend code or SQL files. To
            provision or switch the founder login to <code>{TARGET_FOUNDER_EMAIL}</code> without
            creating conflicting roles:
          </p>
          <ol
            style={{
              margin: '0 0 14px',
              paddingLeft: '20px',
              color: 'var(--color-text-secondary)',
              fontSize: '13.5px',
              lineHeight: 1.65,
            }}
          >
            <li>
              Open <strong>Supabase Dashboard → Authentication → Users → Add user</strong> (or edit
              your existing founder Auth email to <code>{TARGET_FOUNDER_EMAIL}</code>), set your
              chosen strong password inside Supabase Auth, and enable email confirmation.
            </li>
            <li>
              Link that single Auth UUID to <code>public.admin_users</code> with{' '}
              <code>role = &apos;founder&apos;</code> using the idempotent SQL snippet below.
            </li>
            <li>
              Keep database safeguards active: <code>admin_users_role_check</code> restricts roles to{' '}
              <code>&apos;founder&apos;</code>, and <code>enforce_last_active_founder</code> +{' '}
              <code>forbid_admin_users_truncate</code> prevent locking yourself out.
            </li>
          </ol>

          <pre
            style={{
              margin: '0 0 12px',
              padding: '12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: '#111114',
              border: '1px solid var(--color-border-subtle)',
              color: '#e5e7eb',
              fontSize: '12px',
              overflowX: 'auto',
            }}
          >
            {BOOTSTRAP_SQL_TEMPLATE}
          </pre>

          <Button variant="secondary" onClick={() => void handleCopySql()}>
            {copiedSql ? 'Copied SQL snippet' : 'Copy founder bootstrap SQL'}
          </Button>
        </div>
      </details>
    </div>
  );
}
