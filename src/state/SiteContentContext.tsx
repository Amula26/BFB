import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchAboutContent,
  fetchConsultingContent,
  fetchCoursesContent,
  fetchHomeContent,
  fetchShellConfig,
} from '../services/contentService';
import type {
  AboutContentBundle,
  ConsultingContentBundle,
  CoursesContentBundle,
  HomeContentBundle,
  ShellConfigBundle,
} from '../types/cms';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

interface SectionState<T> {
  data: T | null;
  status: LoadStatus;
  error: string | null;
}

interface SiteContentContextValue {
  shell: ShellConfigBundle | null;
  shellStatus: LoadStatus;
  shellError: string | null;
  reloadShell: () => void;
  home: SectionState<HomeContentBundle>;
  loadHome: () => void;
  consulting: SectionState<ConsultingContentBundle>;
  loadConsulting: () => void;
  courses: SectionState<CoursesContentBundle>;
  loadCourses: (courseSlug?: string, force?: boolean) => void;
  invalidateCoursesCache: () => void;
  invalidateAllPublicCaches: () => void;
  about: SectionState<AboutContentBundle>;
  loadAbout: () => void;
}

const SiteContentContext = createContext<SiteContentContextValue | null>(null);

export function SiteContentProvider({ children }: { children: ReactNode }) {
  const [shell, setShell] = useState<ShellConfigBundle | null>(null);
  const [shellStatus, setShellStatus] = useState<LoadStatus>('loading');
  const [shellError, setShellError] = useState<string | null>(null);

  const [home, setHome] = useState<SectionState<HomeContentBundle>>({
    data: null,
    status: 'idle',
    error: null,
  });
  const [consulting, setConsulting] = useState<SectionState<ConsultingContentBundle>>({
    data: null,
    status: 'idle',
    error: null,
  });
  const [courses, setCourses] = useState<SectionState<CoursesContentBundle>>({
    data: null,
    status: 'idle',
    error: null,
  });
  const [about, setAbout] = useState<SectionState<AboutContentBundle>>({
    data: null,
    status: 'idle',
    error: null,
  });

  // In-flight promise deduplication so route mounts never trigger duplicate Supabase requests
  const inFlight = useRef<Record<string, Promise<unknown> | undefined>>({});

  const loadShell = useCallback(async () => {
    setShellStatus('loading');
    setShellError(null);
    try {
      const data = await fetchShellConfig();
      setShell(data);
      setShellStatus('ready');
    } catch (err) {
      setShellError(err instanceof Error ? err.message : 'Unable to connect to Supabase backend.');
      setShellStatus('error');
    }
  }, []);

  useEffect(() => {
    void loadShell();
  }, [loadShell]);

  const makeSectionLoader = <T,>(
    key: string,
    fetcher: () => Promise<T>,
    setState: React.Dispatch<React.SetStateAction<SectionState<T>>>,
    fallbackMsg: string
  ) => {
    return () => {
      if (inFlight.current[key]) return;
      setState((prev) => {
        if (prev.status === 'ready' && prev.data) return prev;
        return { ...prev, status: 'loading', error: null };
      });
      const promise = fetcher()
        .then((data) => {
          setState({ data, status: 'ready', error: null });
        })
        .catch((err) => {
          setState({
            data: null,
            status: 'error',
            error: err instanceof Error ? err.message : fallbackMsg,
          });
        })
        .finally(() => {
          delete inFlight.current[key];
        });
      inFlight.current[key] = promise;
    };
  };

  const loadHome = useCallback(() => {
    if (home.status === 'ready' && home.data) return;
    makeSectionLoader('home', fetchHomeContent, setHome, 'Unable to load homepage content.')();
  }, [home.status, home.data]);

  const loadConsulting = useCallback(() => {
    if (consulting.status === 'ready' && consulting.data) return;
    makeSectionLoader(
      'consulting',
      fetchConsultingContent,
      setConsulting,
      'Unable to load consulting details.'
    )();
  }, [consulting.status, consulting.data]);

  const loadedCourseSlugRef = useRef<string | undefined>(undefined);

  const loadCourses = useCallback(
    (courseSlug?: string, force = false) => {
      if (!force && courses.status === 'ready' && courses.data && loadedCourseSlugRef.current === courseSlug) {
        return;
      }
      loadedCourseSlugRef.current = courseSlug;
      if (force) {
        delete inFlight.current.courses;
      }
      makeSectionLoader(
        'courses',
        () => fetchCoursesContent(courseSlug),
        setCourses,
        'Unable to load course curriculum.'
      )();
    },
    [courses.status, courses.data]
  );

  const invalidateCoursesCache = useCallback(() => {
    loadedCourseSlugRef.current = undefined;
    delete inFlight.current.courses;
    setCourses({ data: null, status: 'idle', error: null });
  }, []);

  const invalidateAllPublicCaches = useCallback(() => {
    loadedCourseSlugRef.current = undefined;
    inFlight.current = {};
    setHome({ data: null, status: 'idle', error: null });
    setConsulting({ data: null, status: 'idle', error: null });
    setCourses({ data: null, status: 'idle', error: null });
    setAbout({ data: null, status: 'idle', error: null });
    void loadShell();
  }, [loadShell]);

  const loadAbout = useCallback(() => {
    if (about.status === 'ready' && about.data) return;
    makeSectionLoader('about', fetchAboutContent, setAbout, 'Unable to load founder profile.')();
  }, [about.status, about.data]);

  return (
    <SiteContentContext.Provider
      value={{
        shell,
        shellStatus,
        shellError,
        reloadShell: loadShell,
        home,
        loadHome,
        consulting,
        loadConsulting,
        courses,
        loadCourses,
        invalidateCoursesCache,
        invalidateAllPublicCaches,
        about,
        loadAbout,
      }}
    >
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteShell(): ShellConfigBundle {
  const ctx = useContext(SiteContentContext);
  if (!ctx || !ctx.shell) {
    throw new Error('useSiteShell must be used when shell configuration is ready');
  }
  return ctx.shell;
}

export function useSiteShellState() {
  const ctx = useContext(SiteContentContext);
  if (!ctx) {
    throw new Error('useSiteShellState must be used inside SiteContentProvider');
  }
  return {
    shell: ctx.shell,
    status: ctx.shellStatus,
    errorMessage: ctx.shellError,
    reload: ctx.reloadShell,
    invalidateAllPublicCaches: ctx.invalidateAllPublicCaches,
  };
}

export function useHomeContent(): SectionState<HomeContentBundle> & { reload: () => void } {
  const ctx = useContext(SiteContentContext);
  if (!ctx) throw new Error('useHomeContent must be used inside SiteContentProvider');
  const { home, loadHome } = ctx;
  useEffect(() => {
    loadHome();
  }, [loadHome]);
  return { ...home, reload: loadHome };
}

export function useConsultingContent(): SectionState<ConsultingContentBundle> & { reload: () => void } {
  const ctx = useContext(SiteContentContext);
  if (!ctx) throw new Error('useConsultingContent must be used inside SiteContentProvider');
  const { consulting, loadConsulting } = ctx;
  useEffect(() => {
    loadConsulting();
  }, [loadConsulting]);
  return { ...consulting, reload: loadConsulting };
}

export function useCoursesContent(
  courseSlug?: string
): SectionState<CoursesContentBundle> & {
  reload: () => void;
  invalidateCoursesCache: () => void;
} {
  const ctx = useContext(SiteContentContext);
  if (!ctx) throw new Error('useCoursesContent must be used inside SiteContentProvider');
  const { courses, loadCourses, invalidateCoursesCache } = ctx;
  useEffect(() => {
    loadCourses(courseSlug);
  }, [loadCourses, courseSlug]);
  return {
    ...courses,
    reload: () => loadCourses(courseSlug, true),
    invalidateCoursesCache,
  };
}

export function useAboutContent(): SectionState<AboutContentBundle> & { reload: () => void } {
  const ctx = useContext(SiteContentContext);
  if (!ctx) throw new Error('useAboutContent must be used inside SiteContentProvider');
  const { about, loadAbout } = ctx;
  useEffect(() => {
    loadAbout();
  }, [loadAbout]);
  return { ...about, reload: loadAbout };
}
