import type { UiCopyMap } from '../../types/cms';
import styles from './CourseMetaPills.module.css';

interface CourseMetaPillsProps {
  lessonCount: number;
  topicCount: number;
  workbooksLabel: string;
  uiCopy: UiCopyMap;
}

export function CourseMetaPills({
  lessonCount,
  topicCount,
  workbooksLabel,
  uiCopy,
}: CourseMetaPillsProps) {
  const items = [
    `${lessonCount} ${uiCopy.courseLessonsUnit}`,
    `${topicCount} ${uiCopy.courseTopicsUnit}`,
    workbooksLabel,
  ];

  return (
    <ul className={styles.metaList} aria-label={uiCopy.courseOverviewAria}>
      {items.map((item) => (
        <li key={item} className={styles.pill}>
          {item}
        </li>
      ))}
    </ul>
  );
}
