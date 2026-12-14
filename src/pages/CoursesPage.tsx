import { CourseMetaPills } from '../components/course/CourseMetaPills';
import { LessonCard } from '../components/course/LessonCard';
import { SectionFeedback } from '../components/ui/SectionFeedback';
import { useCoursesContent, useSiteShell } from '../state/SiteContentContext';
import styles from './CoursesPage.module.css';

export function CoursesPage() {
  const { settings } = useSiteShell();
  const { data, status, error, reload } = useCoursesContent();

  return (
    <div className="page">
      <section className={styles.hero} aria-labelledby="course-heading">
        <h1 id="course-heading" className="page-title">
          {settings.coursesPageTitle}
        </h1>
        <p className="lead">{settings.coursesPageLead}</p>

        {data ? (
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
          <h2 id="curriculum-heading" className="section-title">
            {settings.coursesSectionTitle}
          </h2>
        </div>

        {status === 'loading' || status === 'idle' ? (
          <SectionFeedback mode="loading" message={settings.uiCopy.loadingApp} />
        ) : status === 'error' || !data ? (
          <SectionFeedback
            mode="error"
            message={error || settings.uiCopy.errorHeading}
            retryLabel={settings.uiCopy.errorRetry}
            onRetry={reload}
          />
        ) : data.curriculumLessons.length === 0 ? (
          <SectionFeedback mode="empty" message={settings.coursesLockedStatusLabel} />
        ) : (
          <div className={styles.curriculumList}>
            {data.curriculumLessons.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
