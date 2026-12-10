import { CourseMetaPills } from '../components/course/CourseMetaPills';
import { LessonCard } from '../components/course/LessonCard';
import { CURRICULUM_LESSONS } from '../data/curriculum';
import styles from './CoursesPage.module.css';

export function CoursesPage() {
  const totalTopics = CURRICULUM_LESSONS.reduce((sum, lesson) => sum + lesson.topics.length, 0);

  return (
    <div className="page">
      <section className={styles.hero} aria-labelledby="course-heading">
        <h1 id="course-heading" className="page-title">
          Understand the foundations of building web and mobile apps.
        </h1>
        <p className="lead">
          A structured learning path across people, design, business, product, technology and
          AI-assisted development. Browse the full curriculum and see what is coming next.
        </p>

        <CourseMetaPills lessonCount={CURRICULUM_LESSONS.length} topicCount={totalTopics} />
      </section>

      <section aria-labelledby="curriculum-heading">
        <div className={styles.curriculumHeader}>
          <h2 id="curriculum-heading" className="section-title">
            Course curriculum
          </h2>
        </div>

        <div className={styles.curriculumList}>
          {CURRICULUM_LESSONS.map((lesson, index) => (
            <LessonCard key={lesson.title} lesson={lesson} index={index} />
          ))}
        </div>
      </section>
    </div>
  );
}
