import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CourseMetaPills } from '../components/course/CourseMetaPills';
import { LessonCard } from '../components/course/LessonCard';
import { Button } from '../components/ui/Button';
import { SectionFeedback } from '../components/ui/SectionFeedback';
import { useCoursesContent, useSiteShell } from '../state/SiteContentContext';
import styles from './CoursesPage.module.css';

export function CoursesPage() {
  const { courseSlug } = useParams<{ courseSlug?: string }>();
  const { settings } = useSiteShell();
  const { data, status, error, reload } = useCoursesContent(courseSlug);

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'locked'>('all');

  const selectedCourse = data?.selectedCourse ?? null;
  const isCourseLocked = Boolean(selectedCourse?.isLocked);
  const headingTitle = selectedCourse?.title || settings.coursesPageTitle;
  const headingLead = selectedCourse?.description || settings.coursesPageLead;

  const { openCount, lockedCount, filteredLessons } = useMemo(() => {
    const all = data?.curriculumLessons ?? [];
    const open = all.filter((l) => !isCourseLocked && !l.isLocked).length;
    const locked = all.length - open;
    const cleanQuery = query.trim().toLowerCase();

    const filtered = all.filter((lesson) => {
      const effectivelyLocked = isCourseLocked || lesson.isLocked;
      if (filterMode === 'open' && effectivelyLocked) return false;
      if (filterMode === 'locked' && !effectivelyLocked) return false;
      if (!cleanQuery) return true;
      const inLesson =
        lesson.title.toLowerCase().includes(cleanQuery) ||
        lesson.description.toLowerCase().includes(cleanQuery) ||
        String(lesson.lessonNumber).includes(cleanQuery);
      const inTopics = lesson.topics.some((t) => t.title.toLowerCase().includes(cleanQuery));
      return inLesson || inTopics;
    });

    return { openCount: open, lockedCount: locked, filteredLessons: filtered };
  }, [data?.curriculumLessons, isCourseLocked, query, filterMode]);

  return (
    <div className="page">
      <section className={styles.hero} aria-labelledby="course-heading">
        {data && data.courses.length > 1 ? (
          <nav className={styles.courseSwitcher} aria-label="Published courses">
            {data.courses.map((course, idx) => {
              const isSelected = selectedCourse?.id === course.id;
              const target = idx === 0 ? '/courses' : `/courses/${course.slug}`;
              return (
                <Link
                  key={course.id}
                  to={target}
                  className={`${styles.coursePill} ${isSelected ? styles.coursePillActive : ''}`}
                >
                  <span>{course.title}</span>
                  {course.isLocked ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-label="Locked"
                    >
                      <rect x="4" y="11" width="16" height="9" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        ) : null}

        <h1 id="course-heading" className="page-title">
          {data?.requestedCourseUnavailable ? 'Course unavailable' : headingTitle}
        </h1>
        <p className="lead">
          {data?.requestedCourseUnavailable
            ? 'This course is either unpublished, archived, or does not exist.'
            : headingLead}
        </p>

        {data && !data.requestedCourseUnavailable ? (
          <CourseMetaPills
            lessonCount={data.curriculumLessons.length}
            topicCount={data.totalTopicsCount}
            workbooksLabel={settings.coursesWorkbooksLabel}
            uiCopy={settings.uiCopy}
          />
        ) : null}
      </section>

      <section aria-labelledby="curriculum-heading">
        <div className={styles.curriculumHeader}>
          <h2 id="curriculum-heading" className="section-title" style={{ margin: 0 }}>
            {settings.coursesSectionTitle}
          </h2>
        </div>

        {isCourseLocked ? (
          <div className={styles.lockedBanner} role="status">
            This course is currently locked by the founder. Lesson titles remain visible in the
            curriculum outline, and lesson materials will unlock here when released.
          </div>
        ) : null}

        {status === 'loading' || status === 'idle' ? (
          <SectionFeedback mode="loading" message={settings.uiCopy.loadingApp} />
        ) : status === 'error' || !data ? (
          <SectionFeedback
            mode="error"
            message={error || settings.uiCopy.errorHeading}
            retryLabel={settings.uiCopy.errorRetry}
            onRetry={reload}
          />
        ) : data.requestedCourseUnavailable ? (
          <SectionFeedback mode="empty" message="Course not found or currently unpublished." />
        ) : data.curriculumLessons.length === 0 ? (
          <SectionFeedback mode="empty" message={settings.coursesLockedStatusLabel} />
        ) : (
          <>
            <div className={styles.filterToolbar}>
              <input
                type="search"
                className={styles.searchControl}
                aria-label="Search lessons or topics"
                placeholder={`Search ${data.curriculumLessons.length} lessons...`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className={styles.filterPills} role="group" aria-label="Filter lessons by availability">
                <button
                  type="button"
                  aria-pressed={filterMode === 'all'}
                  className={`${styles.filterChip} ${filterMode === 'all' ? styles.filterChipActive : ''}`}
                  onClick={() => setFilterMode('all')}
                >
                  All ({data.curriculumLessons.length})
                </button>
                {openCount > 0 ? (
                  <button
                    type="button"
                    aria-pressed={filterMode === 'open'}
                    className={`${styles.filterChip} ${filterMode === 'open' ? styles.filterChipActive : ''}`}
                    onClick={() => setFilterMode('open')}
                  >
                    Open ({openCount})
                  </button>
                ) : null}
                {lockedCount > 0 && openCount > 0 ? (
                  <button
                    type="button"
                    aria-pressed={filterMode === 'locked'}
                    className={`${styles.filterChip} ${filterMode === 'locked' ? styles.filterChipActive : ''}`}
                    onClick={() => setFilterMode('locked')}
                  >
                    Coming soon ({lockedCount})
                  </button>
                ) : null}
              </div>
            </div>

            {filteredLessons.length === 0 ? (
              <div style={{ padding: '24px 0' }}>
                <SectionFeedback mode="empty" message={`No lessons match "${query}".`} />
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('');
                    setFilterMode('all');
                  }}
                >
                  Clear filter
                </Button>
              </div>
            ) : (
              <div className={styles.curriculumList}>
                {filteredLessons.map((lesson) => (
                  <LessonCard
                    key={lesson.id}
                    lesson={lesson}
                    courseLocked={isCourseLocked}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
