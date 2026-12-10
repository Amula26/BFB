import styles from './CourseMetaPills.module.css';

interface CourseMetaPillsProps {
  lessonCount: number;
  topicCount: number;
}

export function CourseMetaPills({ lessonCount, topicCount }: CourseMetaPillsProps) {
  const items = [
    `${lessonCount} lessons`,
    `${topicCount} documented topics`,
    '17 practical workbooks planned',
    'Free to explore',
  ];

  return (
    <ul className={styles.metaList} aria-label="Course overview">
      {items.map((item) => (
        <li key={item} className={styles.pill}>
          {item}
        </li>
      ))}
    </ul>
  );
}
