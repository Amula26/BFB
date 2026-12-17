import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  adminDeleteCourse,
  adminDeleteLesson,
  adminDeleteTopic,
  adminDeleteVideo,
  adminDuplicateCourse,
  adminReorderCourses,
  adminReorderLessons,
  adminReorderTopics,
  adminSetCourseState,
  adminSetLessonState,
  adminSetTopicState,
  adminUpsertCourse,
  adminUpsertLesson,
  adminUpsertTopic,
  adminUpsertVideo,
  type AdminCourseLibraryResponse,
  type AdminCourseRecord,
  type AdminLessonRecord,
  type AdminTopicRecord,
  type AdminVideoProvider,
  type AdminVideoRecord,
  type CoursePublishStatus,
  type ItemPublishStatus,
} from '../../services/adminCourseService';
import { Button } from '../ui/Button';
import { StatusPill } from '../ui/StatusPill';
import type { AdminToastMessage } from './AdminShellLayout';
import styles from './AdminCourseManagerPanel.module.css';

interface AdminCourseManagerPanelProps {
  accessToken: string;
  library: AdminCourseLibraryResponse;
  onRefresh: () => Promise<void>;
  onInvalidatePublicCourses: () => void;
  onNotify?: (tone: AdminToastMessage['tone'], text: string) => void;
}

function getEffectiveStateBadge(
  publishStatus: string,
  isLocked: boolean
): { label: string; tone: 'brand' | 'amber' | 'success' } {
  if (publishStatus !== 'published') {
    return { label: publishStatus === 'archived' ? 'archived' : 'draft', tone: 'brand' };
  }
  if (isLocked) {
    return { label: 'locked', tone: 'amber' };
  }
  return { label: 'public & open', tone: 'success' };
}

function ModalDialog({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className={styles.modalBackdrop}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={styles.modalCard}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className={styles.modalHead}>
          <div>
            <h3 className={styles.modalTitle}>{title}</h3>
            {subtitle ? <p className={styles.modalSub}>{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className={styles.modalCloseBtn}
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className={styles.modalBody}>{children}</div>
      </div>
    </div>
  );
}

export function AdminCourseManagerPanel({
  accessToken,
  library,
  onRefresh,
  onInvalidatePublicCourses,
  onNotify,
}: AdminCourseManagerPanelProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [mobileLessonSheetOpen, setMobileLessonSheetOpen] = useState(false);
  const [lessonStudioTab, setLessonStudioTab] = useState<'topics' | 'videos' | 'overview'>('topics');
  const [lessonFilter, setLessonFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const [courseFormOpen, setCourseFormOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<AdminCourseRecord | null>(null);
  const [cTitle, setCTitle] = useState('');
  const [cSlug, setCSlug] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cThumbId, setCThumbId] = useState<string>('');
  const [cStatus, setCStatus] = useState<CoursePublishStatus>('draft');
  const [cLocked, setCLocked] = useState(true);

  const [lessonFormOpen, setLessonFormOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<AdminLessonRecord | null>(null);
  const [lTitle, setLTitle] = useState('');
  const [lSlug, setLSlug] = useState('');
  const [lDesc, setLDesc] = useState('');
  const [lMarkdown, setLMarkdown] = useState('');
  const [lStatusLabel, setLStatusLabel] = useState('Coming soon');
  const [lHasWorkbook, setLHasWorkbook] = useState(false);
  const [lThumbId, setLThumbId] = useState<string>('');
  const [lStatus, setLStatus] = useState<ItemPublishStatus>('draft');
  const [lLocked, setLLocked] = useState(true);

  const [topicFormOpen, setTopicFormOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<AdminTopicRecord | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tStatus, setTStatus] = useState<ItemPublishStatus>('published');
  const [tLocked, setTLocked] = useState(true);
  const [tMarkdown, setTMarkdown] = useState('');
  const [tMediaId, setTMediaId] = useState<string>('');

  const [videoFormOpen, setVideoFormOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<AdminVideoRecord | null>(null);
  const [vTitle, setVTitle] = useState('');
  const [vDesc, setVDesc] = useState('');
  const [vTopicId, setVTopicId] = useState<string>('');
  const [vProvider, setVProvider] = useState<AdminVideoProvider>('youtube');
  const [vExtId, setVExtId] = useState('');
  const [vDuration, setVDuration] = useState('0');
  const [vFreeOpen, setVFreeOpen] = useState(true);
  const [vPublished, setVPublished] = useState(true);

  const [coursePreviewOpen, setCoursePreviewOpen] = useState(false);
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<number | null>(null);
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<number | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const anySubModalOpen =
    courseFormOpen ||
    lessonFormOpen ||
    topicFormOpen ||
    videoFormOpen ||
    coursePreviewOpen ||
    confirmDeleteCourseId !== null ||
    confirmDeleteLessonId !== null;

  useEffect(() => {
    if (!mobileLessonSheetOpen || anySubModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileLessonSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileLessonSheetOpen, anySubModalOpen]);

  useEffect(() => {
    if (library.courses.length > 0 && !library.courses.some((c) => c.id === selectedCourseId)) {
      setSelectedCourseId(library.courses[0].id);
    }
  }, [library.courses, selectedCourseId]);

  const effectiveCourseId = selectedCourseId ?? library.courses[0]?.id ?? 1;
  const selectedCourse = useMemo(
    () => library.courses.find((c) => c.id === effectiveCourseId) ?? null,
    [library.courses, effectiveCourseId]
  );

  const courseLessons = useMemo(() => {
    if (!library.schemaReady) return library.lessons;
    return library.lessons.filter((l) => (l.course_id ?? 1) === effectiveCourseId);
  }, [library.lessons, library.schemaReady, effectiveCourseId]);

  const filteredCourseLessons = useMemo(() => {
    if (lessonFilter === 'unlocked') return courseLessons.filter((l) => !l.is_locked);
    if (lessonFilter === 'locked') return courseLessons.filter((l) => l.is_locked);
    return courseLessons;
  }, [courseLessons, lessonFilter]);

  useEffect(() => {
    if (courseLessons.length > 0 && !courseLessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(courseLessons[0].id);
    } else if (courseLessons.length === 0) {
      setSelectedLessonId(null);
    }
  }, [courseLessons, selectedLessonId]);

  const selectedLesson = useMemo(
    () => courseLessons.find((l) => l.id === selectedLessonId) ?? null,
    [courseLessons, selectedLessonId]
  );

  const lessonTopics = useMemo(
    () => (selectedLesson ? library.topics.filter((t) => t.lesson_id === selectedLesson.id) : []),
    [library.topics, selectedLesson]
  );

  const lessonVideos = useMemo(
    () => (selectedLesson ? library.videos.filter((v) => v.lesson_id === selectedLesson.id) : []),
    [library.videos, selectedLesson]
  );

  const mediaMap = useMemo(() => {
    const m = new Map<number, (typeof library.mediaAssets)[number]>();
    for (const a of library.mediaAssets) m.set(a.id, a);
    return m;
  }, [library.mediaAssets]);

  const runMutation = async (fn: () => Promise<void>, message: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
      onInvalidatePublicCourses();
      await onRefresh();
      onNotify?.('success', message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operation failed.';
      setErrorMsg(msg);
      onNotify?.('danger', msg);
    } finally {
      setBusy(false);
    }
  };

  const openCourseEditor = (course?: AdminCourseRecord) => {
    setEditingCourse(course ?? null);
    setCTitle(course?.title ?? '');
    setCSlug(course?.slug ?? '');
    setCDesc(course?.description ?? '');
    setCThumbId(course?.thumbnail_asset_id ? String(course.thumbnail_asset_id) : '');
    setCStatus(course?.publish_status ?? 'draft');
    setCLocked(course ? course.is_locked : false);
    setCourseFormOpen(true);
  };

  const handleSaveCourse = async (e: FormEvent) => {
    e.preventDefault();
    await runMutation(async () => {
      const res = await adminUpsertCourse(accessToken, {
        id: editingCourse?.id,
        title: cTitle,
        slug: cSlug,
        description: cDesc,
        thumbnailAssetId: cThumbId ? Number(cThumbId) : null,
        publishStatus: cStatus,
        isLocked: cLocked,
      });
      setCourseFormOpen(false);
      setEditingCourse(null);
      if (res.course?.id) setSelectedCourseId(res.course.id);
    }, editingCourse ? 'Course updated.' : 'Course created.');
  };

  const openLessonEditor = (lesson?: AdminLessonRecord) => {
    setEditingLesson(lesson ?? null);
    setLTitle(lesson?.title ?? '');
    setLSlug(lesson?.slug ?? '');
    setLDesc(lesson?.description ?? '');
    setLMarkdown(lesson?.content_markdown ?? '');
    setLStatusLabel(lesson?.status_label ?? 'Coming soon');
    setLHasWorkbook(Boolean(lesson?.has_workbook));
    setLThumbId(lesson?.thumbnail_asset_id ? String(lesson.thumbnail_asset_id) : '');
    setLStatus(lesson?.publish_status ?? 'published');
    setLLocked(lesson ? lesson.is_locked : false);
    setLessonFormOpen(true);
  };

  const handleSaveLesson = async (e: FormEvent) => {
    e.preventDefault();
    await runMutation(async () => {
      const res = await adminUpsertLesson(accessToken, {
        id: editingLesson?.id,
        courseId: effectiveCourseId,
        lessonNumber: editingLesson?.lesson_number,
        title: lTitle,
        slug: lSlug || undefined,
        description: lDesc,
        contentMarkdown: lMarkdown,
        statusLabel: lStatusLabel,
        hasWorkbook: lHasWorkbook,
        thumbnailAssetId: lThumbId ? Number(lThumbId) : null,
        publishStatus: lStatus,
        isLocked: lLocked,
      });
      setLessonFormOpen(false);
      setEditingLesson(null);
      if (res.lesson?.id) setSelectedLessonId(res.lesson.id);
    }, editingLesson ? 'Lesson updated.' : 'Lesson created.');
  };

  const openTopicEditor = (topic?: AdminTopicRecord) => {
    setEditingTopic(topic ?? null);
    setTTitle(topic?.title ?? '');
    setTStatus(topic?.publish_status ?? 'published');
    setTLocked(topic ? topic.is_locked : false);
    setTMarkdown(topic?.content_markdown ?? '');
    setTMediaId(topic?.media_asset_id ? String(topic.media_asset_id) : '');
    setTopicFormOpen(true);
  };

  const handleSaveTopic = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLesson) return;
    await runMutation(async () => {
      await adminUpsertTopic(accessToken, {
        id: editingTopic?.id,
        lessonId: selectedLesson.id,
        topicNumber: editingTopic?.topic_number,
        title: tTitle,
        publishStatus: tStatus,
        isLocked: tLocked,
        contentMarkdown: tMarkdown,
        mediaAssetId: tMediaId ? Number(tMediaId) : null,
      });
      setTopicFormOpen(false);
      setEditingTopic(null);
    }, editingTopic ? 'Topic updated.' : 'Topic added.');
  };

  const openVideoEditor = (video?: AdminVideoRecord) => {
    setEditingVideo(video ?? null);
    setVTitle(video?.title ?? '');
    setVDesc(video?.description ?? '');
    setVTopicId(video?.topic_id ? String(video.topic_id) : '');
    setVProvider(video?.video_provider ?? 'youtube');
    setVExtId(video?.external_video_id ?? '');
    setVDuration(String(video?.duration_seconds ?? 0));
    setVFreeOpen(video ? video.is_free_open : true);
    setVPublished(video ? video.is_published : true);
    setVideoFormOpen(true);
  };

  const handleSaveVideo = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLesson) return;
    await runMutation(async () => {
      await adminUpsertVideo(accessToken, {
        id: editingVideo?.id,
        lessonId: selectedLesson.id,
        topicId: vTopicId ? Number(vTopicId) : null,
        title: vTitle,
        description: vDesc,
        videoProvider: vProvider,
        externalVideoId: vExtId,
        durationSeconds: Number(vDuration) || 0,
        isFreeOpen: vFreeOpen,
        isPublished: vPublished,
      });
      setVideoFormOpen(false);
      setEditingVideo(null);
    }, editingVideo ? 'Video updated.' : 'Video added.');
  };

  const reorderCourseByDelta = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= library.courses.length) return;
    const ids = library.courses.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await runMutation(
      () => adminReorderCourses(accessToken, ids).then(() => undefined),
      'Course order updated.'
    );
  };

  const reorderLessonByDelta = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= courseLessons.length) return;
    const ids = courseLessons.map((l) => l.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await runMutation(
      () => adminReorderLessons(accessToken, ids).then(() => undefined),
      'Lesson order updated.'
    );
  };

  const reorderTopicByDelta = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= lessonTopics.length) return;
    const ids = lessonTopics.map((t) => t.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    await runMutation(
      () => adminReorderTopics(accessToken, ids).then(() => undefined),
      'Topic order updated.'
    );
  };

  const selectedCourseIdx = selectedCourse
    ? library.courses.findIndex((c) => c.id === selectedCourse.id)
    : -1;

  const selectedCourseBadge = selectedCourse
    ? getEffectiveStateBadge(selectedCourse.publish_status, selectedCourse.is_locked)
    : { label: 'published', tone: 'success' as const };

  const selectedLessonBadge = selectedLesson
    ? getEffectiveStateBadge(selectedLesson.publish_status, selectedLesson.is_locked)
    : null;

  return (
    <div className={styles.root}>
      {errorMsg ? (
        <p className={styles.msgError} role="alert">
          {errorMsg}
        </p>
      ) : null}

      {/* Compact Top Course Switcher + Selected Course Bar */}
      <section className={styles.courseBar} aria-label="Course selector and actions">
        <div className={styles.courseBarTop}>
          <div className={styles.courseTabs} role="tablist" aria-label="Select course">
            {library.courses.map((course) => {
              const isSel = course.id === effectiveCourseId;
              return (
                <button
                  key={course.id}
                  type="button"
                  role="tab"
                  aria-selected={isSel}
                  className={`${styles.courseChip} ${isSel ? styles.courseChipActive : ''}`}
                  onClick={() => setSelectedCourseId(course.id)}
                >
                  <span>{course.title}</span>
                  <small className={styles.courseChipMeta}>
                    {library.lessons.filter((l) => (l.course_id ?? 1) === course.id).length}
                  </small>
                </button>
              );
            })}
          </div>

          <Button
            variant="primary"
            disabled={busy || !library.schemaReady}
            onClick={() => openCourseEditor()}
          >
            + New Course
          </Button>
        </div>

        {selectedCourse ? (
          <div className={styles.courseActionStrip}>
            <div className={styles.courseMetaGroup}>
              <StatusPill label={selectedCourseBadge.label} tone={selectedCourseBadge.tone} />
              <span className={styles.metaLine}>
                /{selectedCourse.slug} · {courseLessons.length} lessons
              </span>
            </div>

            <div className={styles.courseBtnGroup}>
              <button
                type="button"
                className={styles.miniBtn}
                disabled={busy}
                onClick={() =>
                  void runMutation(
                    () =>
                      adminSetCourseState(accessToken, selectedCourse.id, {
                        isLocked: !selectedCourse.is_locked,
                      }).then(() => undefined),
                    selectedCourse.is_locked ? 'Course unlocked.' : 'Course locked.'
                  )
                }
              >
                {selectedCourse.is_locked ? 'Unlock Course' : 'Lock Course'}
              </button>

              <button
                type="button"
                className={styles.miniBtn}
                disabled={busy}
                onClick={() =>
                  void runMutation(
                    () =>
                      adminSetCourseState(accessToken, selectedCourse.id, {
                        publishStatus:
                          selectedCourse.publish_status === 'published' ? 'unpublished' : 'published',
                      }).then(() => undefined),
                    selectedCourse.publish_status === 'published'
                      ? 'Course unpublished.'
                      : 'Course published.'
                  )
                }
              >
                {selectedCourse.publish_status === 'published' ? 'Unpublish' : 'Publish'}
              </button>

              <button
                type="button"
                className={styles.miniBtn}
                disabled={busy}
                onClick={() => openCourseEditor(selectedCourse)}
              >
                Edit Course
              </button>

              <button
                type="button"
                className={styles.miniBtn}
                disabled={busy}
                onClick={() =>
                  void runMutation(async () => {
                    const res = await adminDuplicateCourse(accessToken, selectedCourse.id);
                    if (res.course?.id) setSelectedCourseId(res.course.id);
                  }, 'Course duplicated as draft.')
                }
              >
                Duplicate
              </button>

              <button
                type="button"
                className={styles.miniBtn}
                onClick={() => setCoursePreviewOpen(true)}
              >
                Preview
              </button>

              {library.courses.length > 1 ? (
                <>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    disabled={busy || selectedCourseIdx <= 0}
                    onClick={() => void reorderCourseByDelta(selectedCourseIdx, -1)}
                    aria-label="Move course earlier"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    disabled={busy || selectedCourseIdx >= library.courses.length - 1}
                    onClick={() => void reorderCourseByDelta(selectedCourseIdx, 1)}
                    aria-label="Move course later"
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                    disabled={busy}
                    onClick={() => setConfirmDeleteCourseId(selectedCourse.id)}
                  >
                    Delete
                  </button>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      {/* Split Workspace: Left Lesson List | Right Sticky Lesson Decision Dashboard */}
      <div className={styles.splitWorkspace}>
        {/* LEFT PANEL: Scrollable Lessons Navigation */}
        <aside className={styles.leftPanel} aria-label="Lessons directory">
          <div className={styles.panelHead}>
            <div>
              <h2 className={styles.panelTitle}>Lessons ({courseLessons.length})</h2>
              <p className={styles.metaLine}>Pick a lesson to inspect or toggle access</p>
            </div>
            <button
              type="button"
              className={styles.addBtn}
              disabled={busy}
              onClick={() => openLessonEditor()}
            >
              + New Lesson
            </button>
          </div>

          <div className={styles.filterPills}>
            {(['all', 'unlocked', 'locked'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`${styles.filterPill} ${lessonFilter === f ? styles.filterPillActive : ''}`}
                onClick={() => setLessonFilter(f)}
              >
                {f === 'all'
                  ? `All (${courseLessons.length})`
                  : f === 'unlocked'
                    ? `Open (${courseLessons.filter((l) => !l.is_locked).length})`
                    : `Locked (${courseLessons.filter((l) => l.is_locked).length})`}
              </button>
            ))}
          </div>

          <div className={styles.lessonScroll}>
            {filteredCourseLessons.length === 0 ? (
              <div className={styles.emptyCard}>
                No lessons match this filter. Click <strong>+ New Lesson</strong> above to add one.
              </div>
            ) : (
              filteredCourseLessons.map((lesson, visibleIdx) => {
                const isSelected = selectedLesson?.id === lesson.id;
                const badge = getEffectiveStateBadge(lesson.publish_status, lesson.is_locked);
                const tCount = library.topics.filter((t) => t.lesson_id === lesson.id).length;

                return (
                  <button
                    key={lesson.id}
                    type="button"
                    className={`${styles.lessonRow} ${isSelected ? styles.lessonRowActive : ''}`}
                    onClick={() => {
                      setSelectedLessonId(lesson.id);
                      setMobileLessonSheetOpen(true);
                    }}
                  >
                    <div className={styles.lessonRowTop}>
                      <span className={styles.lessonIndex}>
                        {String(visibleIdx + 1).padStart(2, '0')}
                      </span>
                      <strong className={styles.lessonName}>{lesson.title}</strong>
                    </div>
                    <div className={styles.lessonRowMeta}>
                      <span className={styles.metaLine}>{tCount} topics</span>
                      <StatusPill label={badge.label} tone={badge.tone} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Mobile dimmed backdrop when lesson sheet is active (< 980px) */}
        {mobileLessonSheetOpen ? (
          <div
            className={styles.mobileSheetBackdrop}
            aria-hidden="true"
            onClick={() => setMobileLessonSheetOpen(false)}
          />
        ) : null}

        {/* RIGHT STICKY PANEL (Desktop) / BOTTOM-TO-TOP SLIDE SHEET (Mobile) */}
        <section
          className={`${styles.rightStickyPanel} ${
            mobileLessonSheetOpen ? styles.mobileLessonPanelOpen : styles.mobileLessonPanelClosed
          }`}
          aria-label="Selected lesson workspace"
        >
          {!selectedLesson || !selectedLessonBadge ? (
            <div className={styles.emptyCard}>
              Select a lesson on the left panel or click <strong>+ New Lesson</strong> to begin.
            </div>
          ) : (
            <>
              <div className={styles.decisionHeader}>
                <div className={styles.decisionHeaderTop}>
                  <div>
                    <div className={styles.decisionEyebrow}>
                      <span>Selected Lesson · #{courseLessons.findIndex((x) => x.id === selectedLesson.id) + 1}</span>
                      <StatusPill
                        label={selectedLessonBadge.label}
                        tone={selectedLessonBadge.tone}
                      />
                    </div>
                    <h2 className={styles.decisionTitle}>{selectedLesson.title}</h2>
                  </div>
                  <button
                    type="button"
                    className={styles.mobileSheetCloseBtn}
                    onClick={() => setMobileLessonSheetOpen(false)}
                    aria-label="Close lesson sheet"
                  >
                    ✕
                  </button>
                </div>

                <div className={styles.decisionQuickActions}>
                  <Button
                    variant={selectedLesson.is_locked ? 'primary' : 'secondary'}
                    disabled={busy}
                    onClick={() =>
                      void runMutation(
                        () =>
                          adminSetLessonState(accessToken, selectedLesson.id, {
                            isLocked: !selectedLesson.is_locked,
                          }).then(() => undefined),
                        selectedLesson.is_locked ? 'Lesson unlocked.' : 'Lesson locked.'
                      )
                    }
                  >
                    {selectedLesson.is_locked ? 'Unlock Lesson' : 'Lock Lesson'}
                  </Button>

                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void runMutation(
                        () =>
                          adminSetLessonState(accessToken, selectedLesson.id, {
                            publishStatus:
                              selectedLesson.publish_status === 'published' ? 'draft' : 'published',
                          }).then(() => undefined),
                        selectedLesson.publish_status === 'published'
                          ? 'Lesson moved to draft (hidden).'
                          : 'Lesson published.'
                      )
                    }
                  >
                    {selectedLesson.publish_status === 'published' ? 'Hide (Draft)' : 'Publish'}
                  </Button>

                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() => openLessonEditor(selectedLesson)}
                  >
                    Edit
                  </Button>

                  <button
                    type="button"
                    className={styles.miniBtn}
                    disabled={
                      busy || courseLessons.findIndex((x) => x.id === selectedLesson.id) <= 0
                    }
                    onClick={() =>
                      void reorderLessonByDelta(
                        courseLessons.findIndex((x) => x.id === selectedLesson.id),
                        -1
                      )
                    }
                    aria-label="Move lesson up"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className={styles.miniBtn}
                    disabled={
                      busy ||
                      courseLessons.findIndex((x) => x.id === selectedLesson.id) >=
                        courseLessons.length - 1
                    }
                    onClick={() =>
                      void reorderLessonByDelta(
                        courseLessons.findIndex((x) => x.id === selectedLesson.id),
                        1
                      )
                    }
                    aria-label="Move lesson down"
                  >
                    ▼
                  </button>
                  <button
                    type="button"
                    className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                    disabled={busy}
                    onClick={() => setConfirmDeleteLessonId(selectedLesson.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className={styles.studioTabs} role="tablist" aria-label="Lesson workspace tabs">
                <button
                  type="button"
                  role="tab"
                  aria-selected={lessonStudioTab === 'topics'}
                  className={`${styles.studioTab} ${
                    lessonStudioTab === 'topics' ? styles.studioTabActive : ''
                  }`}
                  onClick={() => setLessonStudioTab('topics')}
                >
                  Topics ({lessonTopics.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lessonStudioTab === 'videos'}
                  className={`${styles.studioTab} ${
                    lessonStudioTab === 'videos' ? styles.studioTabActive : ''
                  }`}
                  onClick={() => setLessonStudioTab('videos')}
                >
                  Videos ({lessonVideos.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lessonStudioTab === 'overview'}
                  className={`${styles.studioTab} ${
                    lessonStudioTab === 'overview' ? styles.studioTabActive : ''
                  }`}
                  onClick={() => setLessonStudioTab('overview')}
                >
                  Overview &amp; Preview
                </button>
              </div>

              {lessonStudioTab === 'topics' ? (
                <div className={styles.tabBody}>
                  <div className={styles.tabHeadRow}>
                    <span className={styles.metaLine}>
                      {lessonTopics.filter((t) => !t.is_locked).length} unlocked ·{' '}
                      {lessonTopics.filter((t) => t.is_locked).length} locked
                    </span>
                    <button
                      type="button"
                      className={styles.addBtn}
                      disabled={busy}
                      onClick={() => openTopicEditor()}
                    >
                      + Add Topic
                    </button>
                  </div>

                  {lessonTopics.length === 0 ? (
                    <div className={styles.emptyCard}>
                      No topics in this lesson yet. Click <strong>+ Add Topic</strong> to create one.
                    </div>
                  ) : (
                    <div className={styles.childList}>
                      {lessonTopics.map((topic, idx) => {
                        const tPub = topic.publish_status ?? 'published';
                        const tBadge = getEffectiveStateBadge(tPub, topic.is_locked);
                        return (
                          <div key={topic.id} className={styles.childRow}>
                            <div className={styles.childMain}>
                              <div className={styles.childTitleRow}>
                                <strong>
                                  {topic.topic_number}. {topic.title}
                                </strong>
                                <StatusPill label={tBadge.label} tone={tBadge.tone} />
                              </div>
                              {topic.content_markdown ? (
                                <span className={styles.childExcerpt}>
                                  {topic.content_markdown}
                                </span>
                              ) : null}
                            </div>

                            <div className={styles.childActions}>
                              <button
                                type="button"
                                className={styles.miniBtn}
                                disabled={busy}
                                onClick={() =>
                                  void runMutation(
                                    () =>
                                      adminSetTopicState(accessToken, topic.id, {
                                        isLocked: !topic.is_locked,
                                      }).then(() => undefined),
                                    topic.is_locked ? 'Topic unlocked.' : 'Topic locked.'
                                  )
                                }
                              >
                                {topic.is_locked ? 'Unlock' : 'Lock'}
                              </button>
                              <button
                                type="button"
                                className={styles.miniBtn}
                                disabled={busy}
                                onClick={() =>
                                  void runMutation(
                                    () =>
                                      adminSetTopicState(accessToken, topic.id, {
                                        publishStatus: tPub === 'published' ? 'unpublished' : 'published',
                                      }).then(() => undefined),
                                    tPub === 'published' ? 'Topic unpublished.' : 'Topic published.'
                                  )
                                }
                              >
                                {tPub === 'published' ? 'Unpublish' : 'Publish'}
                              </button>
                              <button
                                type="button"
                                className={styles.miniBtn}
                                disabled={busy || idx === 0}
                                onClick={() => void reorderTopicByDelta(idx, -1)}
                                aria-label="Move topic up"
                              >
                                ▲
                              </button>
                              <button
                                type="button"
                                className={styles.miniBtn}
                                disabled={busy || idx === lessonTopics.length - 1}
                                onClick={() => void reorderTopicByDelta(idx, 1)}
                                aria-label="Move topic down"
                              >
                                ▼
                              </button>
                              <button
                                type="button"
                                className={styles.miniBtn}
                                onClick={() => openTopicEditor(topic)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                                disabled={busy}
                                onClick={() =>
                                  void runMutation(
                                    () =>
                                      adminDeleteTopic(accessToken, topic.id).then(() => undefined),
                                    'Topic deleted.'
                                  )
                                }
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {lessonStudioTab === 'videos' ? (
                <div className={styles.tabBody}>
                  <div className={styles.tabHeadRow}>
                    <span className={styles.metaLine}>
                      {lessonVideos.length} attached video(s)
                    </span>
                    <button
                      type="button"
                      className={styles.addBtn}
                      disabled={busy}
                      onClick={() => openVideoEditor()}
                    >
                      + Add Video
                    </button>
                  </div>

                  {lessonVideos.length === 0 ? (
                    <div className={styles.emptyCard}>
                      No videos attached to this lesson yet. Click <strong>+ Add Video</strong> to link one.
                    </div>
                  ) : (
                    <div className={styles.childList}>
                      {lessonVideos.map((video) => (
                        <div key={video.id} className={styles.childRow}>
                          <div className={styles.childMain}>
                            <div className={styles.childTitleRow}>
                              <strong>{video.title}</strong>
                              <StatusPill
                                label={video.is_published ? 'published' : 'draft'}
                                tone={video.is_published ? 'success' : 'brand'}
                              />
                            </div>
                            <span className={styles.metaLine}>
                              {video.video_provider} · <code>{video.external_video_id}</code>
                              {video.duration_seconds > 0
                                ? ` · ${Math.round(video.duration_seconds / 60)} min`
                                : ''}
                            </span>
                          </div>
                          <div className={styles.childActions}>
                            <button
                              type="button"
                              className={styles.miniBtn}
                              onClick={() => openVideoEditor(video)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={`${styles.miniBtn} ${styles.miniBtnDanger}`}
                              disabled={busy}
                              onClick={() =>
                                void runMutation(
                                  () =>
                                    adminDeleteVideo(accessToken, video.id).then(() => undefined),
                                  'Video deleted.'
                                )
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {lessonStudioTab === 'overview' ? (
                <div className={styles.tabBody}>
                  <div className={styles.previewBox}>
                    <div className="eyebrow">Public Visitor Preview</div>
                    <h3 style={{ margin: '2px 0 4px' }}>{selectedLesson.title}</h3>
                    <p className={styles.metaLine} style={{ margin: 0 }}>
                      {selectedLesson.description || 'No description added yet.'}
                    </p>
                    <div className={styles.previewFacts}>
                      <span>
                        <strong>Slug:</strong> <code>{selectedLesson.slug || '—'}</code>
                      </span>
                      <span>
                        <strong>Status badge:</strong> {selectedLesson.status_label}
                      </span>
                      <span>
                        <strong>Workbook:</strong> {selectedLesson.has_workbook ? 'Attached' : 'None'}
                      </span>
                      <span>
                        <strong>Effective visitor view:</strong>{' '}
                        {selectedCourse?.publish_status !== 'published' ||
                        selectedLesson.publish_status !== 'published'
                          ? 'Hidden from public'
                          : selectedCourse?.is_locked || selectedLesson.is_locked
                            ? `Locked ("${selectedLesson.status_label}")`
                            : `Open (${lessonTopics.filter((t) => (t.publish_status ?? 'published') === 'published' && !t.is_locked).length} unlocked topics visible)`}
                      </span>
                    </div>
                    {selectedLesson.content_markdown ? (
                      <div className={styles.markdownPreview}>
                        {selectedLesson.content_markdown}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>

      {/* CENTERED OVERLAY MODALS (No scrolling to bottom!) */}
      {courseFormOpen ? (
        <ModalDialog
          title={editingCourse ? 'Edit Course' : 'Create New Course'}
          subtitle="Configure course visibility, lock access, and artwork."
          onClose={() => setCourseFormOpen(false)}
        >
          <form className={styles.modalForm} onSubmit={(e) => void handleSaveCourse(e)}>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cfTitle">Course title</label>
                <input
                  id="cfTitle"
                  className={styles.input}
                  required
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="cfSlug">Slug (optional)</label>
                <input
                  id="cfSlug"
                  className={styles.input}
                  placeholder="auto-generated"
                  value={cSlug}
                  onChange={(e) => setCSlug(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className={styles.label} htmlFor="cfDesc">Description</label>
              <textarea
                id="cfDesc"
                className={styles.textarea}
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
              />
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="cfStatus">Publication status</label>
                <select
                  id="cfStatus"
                  className={styles.select}
                  value={cStatus}
                  onChange={(e) => setCStatus(e.target.value as CoursePublishStatus)}
                >
                  <option value="draft">Draft (Founder only)</option>
                  <option value="published">Published (Visible publicly)</option>
                  <option value="unpublished">Unpublished (Hidden)</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="cfThumb">Thumbnail media asset</label>
                <select
                  id="cfThumb"
                  className={styles.select}
                  value={cThumbId}
                  onChange={(e) => setCThumbId(e.target.value)}
                >
                  <option value="">None</option>
                  {library.mediaAssets.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.asset_name} ({a.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={cLocked}
                onChange={(e) => setCLocked(e.target.checked)}
              />
              <span>Lock entire course on public pages</span>
            </label>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setCourseFormOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : editingCourse ? 'Save Course' : 'Create Course'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {lessonFormOpen ? (
        <ModalDialog
          title={editingLesson ? 'Edit Lesson' : 'Create New Lesson'}
          subtitle={selectedCourse ? `Course: ${selectedCourse.title}` : undefined}
          onClose={() => setLessonFormOpen(false)}
        >
          <form className={styles.modalForm} onSubmit={(e) => void handleSaveLesson(e)}>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="lsTitle">Lesson title</label>
                <input
                  id="lsTitle"
                  className={styles.input}
                  required
                  value={lTitle}
                  onChange={(e) => setLTitle(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="lsBadge">Status badge text</label>
                <input
                  id="lsBadge"
                  className={styles.input}
                  value={lStatusLabel}
                  onChange={(e) => setLStatusLabel(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className={styles.label} htmlFor="lsDesc">Description</label>
              <textarea
                id="lsDesc"
                className={styles.textarea}
                value={lDesc}
                onChange={(e) => setLDesc(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="lsMd">Lesson content / study notes</label>
              <textarea
                id="lsMd"
                className={styles.textarea}
                value={lMarkdown}
                onChange={(e) => setLMarkdown(e.target.value)}
              />
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="lsPub">Publication status</label>
                <select
                  id="lsPub"
                  className={styles.select}
                  value={lStatus === 'unpublished' ? 'draft' : lStatus}
                  onChange={(e) => setLStatus(e.target.value as ItemPublishStatus)}
                >
                  <option value="published">Published (Visible)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="lsThumb">Lesson thumbnail</label>
                <select
                  id="lsThumb"
                  className={styles.select}
                  value={lThumbId}
                  onChange={(e) => setLThumbId(e.target.value)}
                >
                  <option value="">None</option>
                  {library.mediaAssets.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.asset_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className={styles.checkGroup}>
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  checked={lLocked}
                  onChange={(e) => setLLocked(e.target.checked)}
                />
                <span>Lock lesson on website</span>
              </label>
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  checked={lHasWorkbook}
                  onChange={(e) => setLHasWorkbook(e.target.checked)}
                />
                <span>Has practical workbook</span>
              </label>
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setLessonFormOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : editingLesson ? 'Save Lesson' : 'Create Lesson'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {topicFormOpen && selectedLesson ? (
        <ModalDialog
          title={editingTopic ? 'Edit Topic' : 'Add Topic'}
          subtitle={`Lesson: ${selectedLesson.title}`}
          onClose={() => setTopicFormOpen(false)}
        >
          <form className={styles.modalForm} onSubmit={(e) => void handleSaveTopic(e)}>
            <div>
              <label className={styles.label} htmlFor="tpTitle">Topic title</label>
              <input
                id="tpTitle"
                className={styles.input}
                required
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
              />
            </div>
            <div>
              <label className={styles.label} htmlFor="tpMd">Topic content / breakdown</label>
              <textarea
                id="tpMd"
                className={styles.textarea}
                value={tMarkdown}
                onChange={(e) => setTMarkdown(e.target.value)}
              />
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="tpPub">Status</label>
                <select
                  id="tpPub"
                  className={styles.select}
                  value={tStatus}
                  onChange={(e) => setTStatus(e.target.value as ItemPublishStatus)}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="unpublished">Unpublished</option>
                </select>
              </div>
              <div>
                <label className={styles.label} htmlFor="tpMedia">Visual asset (optional)</label>
                <select
                  id="tpMedia"
                  className={styles.select}
                  value={tMediaId}
                  onChange={(e) => setTMediaId(e.target.value)}
                >
                  <option value="">None</option>
                  {library.mediaAssets.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.asset_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className={styles.checkLabel}>
              <input
                type="checkbox"
                checked={tLocked}
                onChange={(e) => setTLocked(e.target.checked)}
              />
              <span>Lock topic</span>
            </label>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setTopicFormOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : editingTopic ? 'Save Topic' : 'Add Topic'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {videoFormOpen && selectedLesson ? (
        <ModalDialog
          title={editingVideo ? 'Edit Video' : 'Attach Video'}
          subtitle={`Lesson: ${selectedLesson.title}`}
          onClose={() => setVideoFormOpen(false)}
        >
          <form className={styles.modalForm} onSubmit={(e) => void handleSaveVideo(e)}>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="vdTitle">Video title</label>
                <input
                  id="vdTitle"
                  className={styles.input}
                  required
                  value={vTitle}
                  onChange={(e) => setVTitle(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="vdProv">Provider</label>
                <select
                  id="vdProv"
                  className={styles.select}
                  value={vProvider}
                  onChange={(e) => setVProvider(e.target.value as AdminVideoProvider)}
                >
                  <option value="youtube">YouTube</option>
                  <option value="bunny">Bunny Stream</option>
                  <option value="cloudflare_stream">Cloudflare Stream</option>
                  <option value="external_embed">External Embed URL</option>
                </select>
              </div>
            </div>
            <div className={styles.fieldGrid}>
              <div>
                <label className={styles.label} htmlFor="vdExt">Video ID or Embed URL</label>
                <input
                  id="vdExt"
                  className={styles.input}
                  required
                  value={vExtId}
                  onChange={(e) => setVExtId(e.target.value)}
                />
              </div>
              <div>
                <label className={styles.label} htmlFor="vdDur">Duration (seconds)</label>
                <input
                  id="vdDur"
                  type="number"
                  min={0}
                  className={styles.input}
                  value={vDuration}
                  onChange={(e) => setVDuration(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className={styles.label} htmlFor="vdTopic">Linked topic (optional)</label>
              <select
                id="vdTopic"
                className={styles.select}
                value={vTopicId}
                onChange={(e) => setVTopicId(e.target.value)}
              >
                <option value="">Lesson-wide video</option>
                {lessonTopics.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.topic_number}. {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={styles.label} htmlFor="vdDesc">Description</label>
              <textarea
                id="vdDesc"
                className={styles.textarea}
                value={vDesc}
                onChange={(e) => setVDesc(e.target.value)}
              />
            </div>
            <div className={styles.checkGroup}>
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  checked={vPublished}
                  onChange={(e) => setVPublished(e.target.checked)}
                />
                <span>Published</span>
              </label>
              <label className={styles.checkLabel}>
                <input
                  type="checkbox"
                  checked={vFreeOpen}
                  onChange={(e) => setVFreeOpen(e.target.checked)}
                />
                <span>Free public access</span>
              </label>
            </div>
            <div className={styles.modalActions}>
              <Button variant="secondary" type="button" onClick={() => setVideoFormOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? 'Saving...' : editingVideo ? 'Save Video' : 'Attach Video'}
              </Button>
            </div>
          </form>
        </ModalDialog>
      ) : null}

      {coursePreviewOpen && selectedCourse ? (
        <ModalDialog
          title={`Preview: ${selectedCourse.title}`}
          subtitle="Public visitor visibility summary"
          onClose={() => setCoursePreviewOpen(false)}
        >
          <div className={styles.previewBox}>
            <div className={styles.previewFacts}>
              <span>
                <strong>Status:</strong> {selectedCourse.publish_status}
              </span>
              <span>
                <strong>Access lock:</strong> {selectedCourse.is_locked ? 'Locked' : 'Unlocked'}
              </span>
              <span>
                <strong>Public lessons:</strong>{' '}
                {courseLessons.filter((l) => l.publish_status === 'published').length}
              </span>
            </div>
            <p className={styles.metaLine} style={{ margin: 0 }}>
              {selectedCourse.description || 'No description provided.'}
            </p>
            {selectedCourse.thumbnail_asset_id && mediaMap.get(selectedCourse.thumbnail_asset_id)?.public_url ? (
              <img
                src={mediaMap.get(selectedCourse.thumbnail_asset_id)?.public_url ?? ''}
                alt={selectedCourse.title}
                style={{ maxWidth: '200px', borderRadius: '8px' }}
              />
            ) : null}
          </div>
        </ModalDialog>
      ) : null}

      {confirmDeleteCourseId !== null ? (
        <ModalDialog
          title="Delete Course?"
          subtitle="This will remove the course and any nested lessons, topics, and videos."
          onClose={() => setConfirmDeleteCourseId(null)}
        >
          <p className={styles.metaLine}>
            Confirm deletion? This action cannot be undone from the Admin panel.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={() => setConfirmDeleteCourseId(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() =>
                void runMutation(async () => {
                  const id = confirmDeleteCourseId;
                  setConfirmDeleteCourseId(null);
                  await adminDeleteCourse(accessToken, id, true);
                  setSelectedCourseId(library.courses.find((c) => c.id !== id)?.id ?? null);
                }, 'Course deleted.')
              }
            >
              Confirm Delete Course
            </Button>
          </div>
        </ModalDialog>
      ) : null}

      {confirmDeleteLessonId !== null ? (
        <ModalDialog
          title="Delete Lesson?"
          subtitle="All topics and videos attached to this lesson will also be deleted."
          onClose={() => setConfirmDeleteLessonId(null)}
        >
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={() => setConfirmDeleteLessonId(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() =>
                void runMutation(async () => {
                  const id = confirmDeleteLessonId;
                  setConfirmDeleteLessonId(null);
                  await adminDeleteLesson(accessToken, id, true);
                  setSelectedLessonId(null);
                }, 'Lesson deleted.')
              }
            >
              Confirm Delete Lesson
            </Button>
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
