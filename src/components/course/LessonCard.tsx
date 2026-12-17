import { useState } from 'react';
import { RemoteSvgIcon } from '../ui/RemoteSvgIcon';
import { fetchPublicLessonDetail } from '../../services/contentService';
import { useSiteShell } from '../../state/SiteContentContext';
import type { CourseVideoItem, CurriculumLesson } from '../../types/cms';
import styles from './LessonCard.module.css';

interface LessonCardProps {
  lesson: CurriculumLesson;
  courseLocked?: boolean;
  defaultExpanded?: boolean;
}

function getVideoExternalUrl(video: CourseVideoItem): string | null {
  const id = video.externalVideoId?.trim();
  if (!id) return null;
  if (video.videoProvider === 'youtube') {
    return id.startsWith('http') ? id : `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
  }
  return id.startsWith('http') ? id : null;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function LessonCard({
  lesson,
  courseLocked = false,
  defaultExpanded = false,
}: LessonCardProps) {
  const { lockIconAsset, settings } = useSiteShell();
  const useStorageMedia = settings.uiCopy.mediaBaseMode === 'supabase_storage';
  const [expanded, setExpanded] = useState(defaultExpanded && !courseLocked && !lesson.isLocked);
  const [lessonMarkdown, setLessonMarkdown] = useState<string>('');
  const [loadingDetail, setLoadingDetail] = useState(false);

  const isLocked = courseLocked || lesson.isLocked;
  const num = String(lesson.lessonNumber).padStart(2, '0');
  const displayTopicCount = lesson.topicCount > 0 ? lesson.topicCount : lesson.topics.length;
  const hasVideos = !isLocked && lesson.videos.length > 0;
  const hasTopics = !isLocked && lesson.topics.length > 0;
  const canOpen = !isLocked;

  const handleToggle = async () => {
    if (!canOpen) return;
    const next = !expanded;
    setExpanded(next);
    if (next && !lessonMarkdown && !loadingDetail) {
      setLoadingDetail(true);
      try {
        const md = await fetchPublicLessonDetail(lesson.id);
        setLessonMarkdown(md);
      } finally {
        setLoadingDetail(false);
      }
    }
  };

  const toggleLabel = expanded
    ? 'Close'
    : hasVideos
      ? `Open (${lesson.videos.length} videos · ${lesson.topics.length} topics)`
      : hasTopics
        ? `Open (${lesson.topics.length} topics)`
        : 'Open';

  return (
    <article
      id={`lesson-card-${lesson.id}`}
      className={styles.row}
      aria-label={`Lesson ${num}: ${lesson.title}`}
    >
      <span className={styles.number} aria-hidden="true">
        {num}
      </span>

      <div className={styles.content}>
        <span className={styles.eyebrow}>
          LESSON {num} · {displayTopicCount} TOPICS
        </span>
        <h3 className={styles.title}>{lesson.title}</h3>
        <p className={styles.summary}>{lesson.description}</p>
      </div>

      {isLocked ? (
        <div className={styles.status} aria-label={lesson.statusLabel || 'Locked'}>
          <RemoteSvgIcon
            asset={lockIconAsset}
            useStorage={useStorageMedia}
            size={14}
            fallback={
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="11" width="16" height="9" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            }
          />
          <span>{lesson.statusLabel || 'Locked'}</span>
        </div>
      ) : (
        <div className={styles.controlCol}>
          {lesson.statusLabel && lesson.statusLabel.toLowerCase() !== 'coming soon' ? (
            <span className={styles.smallNote}>{lesson.statusLabel}</span>
          ) : null}
          <button
            type="button"
            className={`${styles.toggleBtn} ${expanded ? styles.toggleBtnActive : ''}`}
            aria-expanded={expanded}
            onClick={handleToggle}
          >
            {toggleLabel}
          </button>
        </div>
      )}

      {canOpen && expanded ? (
        <div className={styles.drawer}>
          {lesson.thumbnailAsset?.publicUrl ? (
            <img
              src={lesson.thumbnailAsset.publicUrl}
              alt={lesson.thumbnailAsset.altText || lesson.title}
              className={styles.lessonThumb}
              loading="lazy"
            />
          ) : null}

          {loadingDetail ? (
            <p className={styles.smallNote}>Loading lesson content…</p>
          ) : lessonMarkdown ? (
            <div className={styles.lessonBody}>
              {lessonMarkdown.split(/\n{2,}/).map((block, idx) => (
                <p key={idx} className={styles.lessonParagraph}>
                  {block}
                </p>
              ))}
            </div>
          ) : null}

          {hasVideos ? (
            lesson.videos.map((video) => {
              const watchUrl = getVideoExternalUrl(video);
              const durationText = formatDuration(video.durationSeconds);

              return (
                <div key={video.id} className={styles.videoRow}>
                  <div>
                    <span className={styles.videoTitle}>{video.title}</span>
                    {durationText ? <span className={styles.videoMeta}>{durationText}</span> : null}
                  </div>

                  {watchUrl ? (
                    <a
                      className={styles.watchLink}
                      href={watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Watch free
                    </a>
                  ) : null}
                </div>
              );
            })
          ) : null}

          {hasTopics ? (
            <div className={styles.topicList}>
              {lesson.topics.map((topic) => (
                <div key={topic.id} className={styles.topicItem}>
                  <div className={styles.topicContentCol}>
                    <span>
                      {topic.topicNumber}. {topic.title}
                    </span>
                    {topic.contentMarkdown ? (
                      <p className={styles.topicNotes}>{topic.contentMarkdown}</p>
                    ) : null}
                    {topic.mediaAsset?.publicUrl ? (
                      <img
                        src={topic.mediaAsset.publicUrl}
                        alt={topic.mediaAsset.altText || topic.title}
                        className={styles.topicMedia}
                        loading="lazy"
                      />
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.smallNote}>
              {lesson.topicCount > 0
                ? 'Topics in this lesson are currently locked by the founder.'
                : 'No topics published in this lesson yet.'}
            </p>
          )}
        </div>
      ) : null}
    </article>
  );
}
