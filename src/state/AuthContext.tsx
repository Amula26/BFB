import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import {
  fetchLearnerDashboard,
  resolveFounderLoginEmail,
  sendEmailOtp,
  signOutAccount,
  verifyEmailOtp,
  type LearnerDashboardResponse,
} from '../services/lmsService';

export const USER_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity
export const USER_ABSOLUTE_SESSION_MS = 24 * 60 * 60 * 1000; // 24 hours max lifetime

const SESSION_META_KEY = 'bfb_user_session_meta_v1';
const DEV_MANUAL_SIGNOUT_KEY = 'bfb_dev_manual_signout_v1';

interface UserSessionMeta {
  userId: string;
  loginAt: number;
  lastActiveAt: number;
}

function readSessionMeta(): UserSessionMeta | null {
  try {
    const raw = localStorage.getItem(SESSION_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserSessionMeta>;
    if (
      typeof parsed.userId === 'string' &&
      typeof parsed.loginAt === 'number' &&
      typeof parsed.lastActiveAt === 'number'
    ) {
      return parsed as UserSessionMeta;
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionMeta(meta: UserSessionMeta): void {
  try {
    localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSessionMeta(): void {
  try {
    localStorage.removeItem(SESSION_META_KEY);
  } catch {
    // Ignore
  }
}

function isMetaExpired(meta: UserSessionMeta, now = Date.now()): boolean {
  return (
    now - meta.lastActiveAt >= USER_IDLE_TIMEOUT_MS ||
    now - meta.loginAt >= USER_ABSOLUTE_SESSION_MS
  );
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  dashboard: LearnerDashboardResponse | null;
  dashboardLoading: boolean;
  dashboardError: string | null;
  sessionExpiredNotice: string | null;
  clearSessionExpiredNotice: () => void;
  loginModalOpen: boolean;
  loginModalPrefillEmail: string;
  openLoginModal: (prefillEmail?: string) => void;
  closeLoginModal: () => void;
  refreshDashboard: () => Promise<void>;
  requestOtp: (email: string, options?: { shouldCreateUser?: boolean }) => Promise<void>;
  verifyOtpCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboard, setDashboard] = useState<LearnerDashboardResponse | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginModalPrefillEmail, setLoginModalPrefillEmail] = useState('');

  const loadDashboard = useCallback(async (accessToken: string) => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const data = await fetchLearnerDashboard(accessToken);
      setDashboard(data);
    } catch (err) {
      setDashboardError(err instanceof Error ? err.message : 'Unable to load account details.');
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  const performAutoLogout = useCallback(async (reason: 'idle' | 'max_age') => {
    clearSessionMeta();
    try {
      sessionStorage.setItem(DEV_MANUAL_SIGNOUT_KEY, '1');
    } catch {
      // Ignore
    }
    await signOutAccount().catch(() => undefined);
    setSession(null);
    setDashboard(null);
    setSessionExpiredNotice(
      reason === 'max_age'
        ? 'Your 24-hour Consultation Profile session has ended for security. Verify your email with a 6-digit code to sign back in.'
        : 'You were signed out automatically after 2 hours of inactivity for security. Verify your email with a 6-digit code to sign back in.'
    );
  }, []);

  useEffect(() => {
    let active = true;
    const founderEmail = resolveFounderLoginEmail('admin');

    const ensureFreshOrAutoLogin = async (currentSession: Session | null) => {
      let resolvedSession = currentSession;

      // Never keep a founder admin session inside the public user client
      if (resolvedSession?.user?.email?.toLowerCase() === founderEmail) {
        await supabase.auth.signOut().catch(() => undefined);
        clearSessionMeta();
        resolvedSession = null;
      }

      if (resolvedSession?.user) {
        const now = Date.now();
        const existingMeta = readSessionMeta();
        if (existingMeta && existingMeta.userId === resolvedSession.user.id) {
          if (isMetaExpired(existingMeta, now)) {
            const reason =
              now - existingMeta.loginAt >= USER_ABSOLUTE_SESSION_MS ? 'max_age' : 'idle';
            if (active) {
              await performAutoLogout(reason);
              setIsLoading(false);
            }
            return;
          }
          writeSessionMeta({ ...existingMeta, lastActiveAt: now });
        } else {
          writeSessionMeta({ userId: resolvedSession.user.id, loginAt: now, lastActiveAt: now });
        }
      }

      // Local-dev-only pre-logged-in test customer (stripped from production builds)
      if (!resolvedSession && import.meta.env.DEV) {
        const devEmail = (import.meta.env.VITE_DEV_TEST_USER_EMAIL as string | undefined)?.trim();
        const devPassword = (import.meta.env.VITE_DEV_TEST_USER_PASSWORD as string | undefined)?.trim();
        let manuallySignedOut = false;
        try {
          manuallySignedOut = sessionStorage.getItem(DEV_MANUAL_SIGNOUT_KEY) === '1';
        } catch {
          manuallySignedOut = false;
        }
        if (devEmail && devPassword && !manuallySignedOut) {
          const { data: devAuth } = await supabase.auth.signInWithPassword({
            email: devEmail,
            password: devPassword,
          });
          if (devAuth?.session?.user) {
            const now = Date.now();
            writeSessionMeta({
              userId: devAuth.session.user.id,
              loginAt: now,
              lastActiveAt: now,
            });
            resolvedSession = devAuth.session;
          }
        }
      }

      if (!active) return;
      setSession(resolvedSession ?? null);
      setIsLoading(false);
      if (resolvedSession?.access_token) {
        void loadDashboard(resolvedSession.access_token);
      }
    };

    supabase.auth
      .getSession()
      .then(({ data }) => {
        void ensureFreshOrAutoLogin(data.session ?? null);
      })
      .catch(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (nextSession?.user?.email?.toLowerCase() === founderEmail) {
        void supabase.auth.signOut().catch(() => undefined);
        clearSessionMeta();
        setSession(null);
        setDashboard(null);
        return;
      }

      if (event === 'SIGNED_IN' && nextSession?.user) {
        const now = Date.now();
        const existingMeta = readSessionMeta();
        if (
          !existingMeta ||
          existingMeta.userId !== nextSession.user.id ||
          isMetaExpired(existingMeta, now)
        ) {
          writeSessionMeta({ userId: nextSession.user.id, loginAt: now, lastActiveAt: now });
        }
        try {
          sessionStorage.removeItem(DEV_MANUAL_SIGNOUT_KEY);
        } catch {
          // Ignore
        }
        setSessionExpiredNotice(null);
      } else if (event === 'SIGNED_OUT') {
        clearSessionMeta();
      }

      setSession(nextSession ?? null);
      if (nextSession?.access_token) {
        void loadDashboard(nextSession.access_token);
      } else {
        setDashboard(null);
        setDashboardError(null);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadDashboard, performAutoLogout]);

  // Enforce 2-hour inactivity and 24-hour absolute session auto-logout
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    let lastRecordedActivity = Date.now();

    const checkExpiration = (): boolean => {
      const now = Date.now();
      const meta = readSessionMeta();
      if (!meta || meta.userId !== userId) {
        writeSessionMeta({ userId, loginAt: now, lastActiveAt: now });
        return false;
      }
      if (now - meta.loginAt >= USER_ABSOLUTE_SESSION_MS) {
        void performAutoLogout('max_age');
        return true;
      }
      if (now - meta.lastActiveAt >= USER_IDLE_TIMEOUT_MS) {
        void performAutoLogout('idle');
        return true;
      }
      return false;
    };

    const recordActivity = () => {
      if (checkExpiration()) return;
      const now = Date.now();
      if (now - lastRecordedActivity < 30_000) return;
      lastRecordedActivity = now;
      const meta = readSessionMeta();
      if (meta && meta.userId === userId) {
        writeSessionMeta({ ...meta, lastActiveAt: now });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!checkExpiration()) {
          recordActivity();
        }
      }
    };

    const onStorageChange = (event: StorageEvent) => {
      if (event.key === SESSION_META_KEY && event.newValue === null) {
        setSession(null);
        setDashboard(null);
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    for (const evt of activityEvents) {
      window.addEventListener(evt, recordActivity, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('storage', onStorageChange);

    const intervalId = window.setInterval(() => {
      if (!checkExpiration() && session?.access_token) {
        void fetchLearnerDashboard(session.access_token)
          .then(setDashboard)
          .catch(() => undefined);
      }
    }, 30_000);

    return () => {
      for (const evt of activityEvents) {
        window.removeEventListener(evt, recordActivity);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('storage', onStorageChange);
      window.clearInterval(intervalId);
    };
  }, [session?.user?.id, session?.access_token, performAutoLogout]);

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice(null);
  }, []);

  const openLoginModal = useCallback((prefillEmail = '') => {
    setLoginModalPrefillEmail(prefillEmail);
    setLoginModalOpen(true);
  }, []);

  const closeLoginModal = useCallback(() => {
    setLoginModalOpen(false);
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (!session?.access_token) return;
    await loadDashboard(session.access_token);
  }, [session?.access_token, loadDashboard]);

  const requestOtp = useCallback(
    async (email: string, options?: { shouldCreateUser?: boolean }) => {
      await sendEmailOtp(email, options);
    },
    []
  );

  const verifyOtpCode = useCallback(async (email: string, code: string) => {
    await verifyEmailOtp(email, code);
  }, []);

  const signOut = useCallback(async () => {
    clearSessionMeta();
    try {
      sessionStorage.setItem(DEV_MANUAL_SIGNOUT_KEY, '1');
    } catch {
      // Ignore
    }
    await signOutAccount();
    setDashboard(null);
    setSessionExpiredNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      isAuthenticated: Boolean(session?.user),
      dashboard,
      dashboardLoading,
      dashboardError,
      sessionExpiredNotice,
      clearSessionExpiredNotice,
      loginModalOpen,
      loginModalPrefillEmail,
      openLoginModal,
      closeLoginModal,
      refreshDashboard,
      requestOtp,
      verifyOtpCode,
      signOut,
    }),
    [
      session,
      isLoading,
      dashboard,
      dashboardLoading,
      dashboardError,
      sessionExpiredNotice,
      clearSessionExpiredNotice,
      loginModalOpen,
      loginModalPrefillEmail,
      openLoginModal,
      closeLoginModal,
      refreshDashboard,
      requestOtp,
      verifyOtpCode,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
