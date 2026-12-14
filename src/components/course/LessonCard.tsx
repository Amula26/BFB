import { useSiteShell } from '../../state/SiteContentContext';
import type { CurriculumLesson } from '../../types/cms';
import { RemoteSvgIcon } from '../ui/RemoteSvgIcon';
import styles from './LessonCard.module.css';

interface LessonCardProps {
  lesson: CurriculumLesson;
}

export function LessonCard({ lesson }: LessonCardProps) {
  const { settings, lockIconAsset } = useSiteShell();
  const useStorage = settings.uiCopy.mediaBaseMode === 'supabase_storage';
  const num = String(lesson.lessonNumber).padStart(2, '0');

  return (
    <article
      className={styles.row}
      aria-label={`Lesson ${num}: ${lesson.title}, ${lesson.statusLabel}`}
    >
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
        <RemoteSvgIcon
          asset={lockIconAsset}
          useStorage={useStorage}
          size={14}
          color="var(--color-brand)"
          fallback={
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="10" width="14" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
            </svg>
          }
        />
        <span>{lesson.statusLabel}</span>
      </div>
    </article>
  );
}
