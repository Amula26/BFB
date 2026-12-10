import type { CurriculumLesson } from '../../data/curriculum';
import styles from './LessonCard.module.css';

interface LessonCardProps {
  lesson: CurriculumLesson;
  index: number;
}

export function LessonCard({ lesson, index }: LessonCardProps) {
  const num = String(index + 1).padStart(2, '0');

  return (
    <article className={styles.row} aria-label={`Lesson ${num}: ${lesson.title}, Coming soon`}>
      <span className={styles.number} aria-hidden="true">
        {num}
      </span>

      <div className={styles.content}>
        <span className={styles.eyebrow}>
          LESSON {num} · {lesson.topics.length} TOPICS
        </span>
        <h3 className={styles.title}>{lesson.title}</h3>
        <p className={styles.summary}>{lesson.description}</p>
      </div>

      <div className={styles.status}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="10" width="14" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
        </svg>
        <span>Coming soon</span>
      </div>
    </article>
  );
}
