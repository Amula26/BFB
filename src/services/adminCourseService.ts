import { invokeEdgeFunction } from '../lib/supabaseClient';

export type CoursePublishStatus = 'draft' | 'published' | 'unpublished' | 'archived';
export type ItemPublishStatus = 'draft' | 'published' | 'unpublished';
export type AdminVideoProvider = 'youtube' | 'cloudflare_stream' | 'bunny' | 'external_embed';

export interface AdminCourseRecord {
  id: number;
  slug: string;
  title: string;
  description: string;
  thumbnail_asset_id: number | null;
  sort_order: number;
  publish_status: CoursePublishStatus;
  is_locked: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminLessonRecord {
  id: number;
  course_id?: number;
  lesson_number: number;
  slug: string | null;
  title: string;
  description: string;
  content_markdown?: string;
  is_locked: boolean;
  status_label: string;
  has_workbook: boolean;
  thumbnail_asset_id: number | null;
  publish_status: ItemPublishStatus;
  is_active: boolean;
}

export interface AdminTopicRecord {
  id: number;
  lesson_id: number;
  topic_number: number;
  title: string;
  publish_status?: ItemPublishStatus;
  is_locked: boolean;
  content_markdown?: string;
  media_asset_id?: number | null;
  is_active: boolean;
}

export interface AdminVideoRecord {
  id: number;
  lesson_id: number;
  topic_id: number | null;
  slug: string;
  title: string;
  description: string;
  video_provider: AdminVideoProvider;
  external_video_id: string;
  duration_seconds: number;
  sort_order: number;
  is_free_open: boolean;
  is_published: boolean;
}

export interface AdminMediaAssetOption {
  id: number;
  slug: string;
  asset_name: string;
  public_url: string | null;
  file_type: string;
  mime_type: string;
  alt_text: string;
  category: string;
}

export interface AdminAuditLogItem {
  id: number;
  admin_role: 'founder';
  action: string;
  entity_table: string;
  entity_id: string;
  note: string;
  created_at: string;
}

export interface AdminFounderAccountInfo {
  userId: string;
  email: string | null;
  role: 'founder';
  totalActiveFounders: number;
  targetFounderEmail: string;
}

export interface AdminCourseLibraryResponse {
  schemaReady: boolean;
  courses: AdminCourseRecord[];
  lessons: AdminLessonRecord[];
  topics: AdminTopicRecord[];
  videos: AdminVideoRecord[];
  mediaAssets: AdminMediaAssetOption[];
  recentLogs: AdminAuditLogItem[];
  founderAccount: AdminFounderAccountInfo;
}

function callAdminCourses<T>(accessToken: string, body: Record<string, unknown>): Promise<T> {
  return invokeEdgeFunction<T>('admin-courses', {
    method: 'POST',
    bearerToken: accessToken,
    body,
  });
}

export async function fetchAdminCourseLibrary(
  accessToken: string
): Promise<AdminCourseLibraryResponse> {
  return callAdminCourses<AdminCourseLibraryResponse>(accessToken, { action: 'list' });
}

export async function adminUpsertCourse(
  accessToken: string,
  course: {
    id?: number;
    slug: string;
    title: string;
    description?: string;
    thumbnailAssetId?: number | null;
    sortOrder?: number;
    publishStatus: CoursePublishStatus;
    isLocked: boolean;
  }
): Promise<{ course: AdminCourseRecord }> {
  return callAdminCourses(accessToken, { action: 'upsert_course', course });
}

export async function adminSetCourseState(
  accessToken: string,
  courseId: number,
  patch: { publishStatus?: CoursePublishStatus; isLocked?: boolean }
): Promise<{ course: AdminCourseRecord }> {
  return callAdminCourses(accessToken, { action: 'set_course_state', courseId, ...patch });
}

export async function adminDuplicateCourse(
  accessToken: string,
  courseId: number
): Promise<{ course: AdminCourseRecord }> {
  return callAdminCourses(accessToken, { action: 'duplicate_course', courseId });
}

export async function adminReorderCourses(
  accessToken: string,
  orderedIds: number[]
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, { action: 'reorder_courses', orderedIds });
}

export async function adminDeleteCourse(
  accessToken: string,
  courseId: number,
  confirmDependencyDelete = false
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, {
    action: 'delete_course',
    courseId,
    confirmDependencyDelete,
  });
}

export async function adminUpsertLesson(
  accessToken: string,
  lesson: {
    id?: number;
    courseId: number;
    lessonNumber?: number;
    slug?: string;
    title: string;
    description?: string;
    contentMarkdown?: string;
    statusLabel?: string;
    hasWorkbook?: boolean;
    thumbnailAssetId?: number | null;
    publishStatus: ItemPublishStatus;
    isLocked: boolean;
  }
): Promise<{ lesson: AdminLessonRecord }> {
  return callAdminCourses(accessToken, { action: 'upsert_lesson', lesson });
}

export async function adminSetLessonState(
  accessToken: string,
  lessonId: number,
  patch: { publishStatus?: ItemPublishStatus; isLocked?: boolean; statusLabel?: string }
): Promise<{ lesson: AdminLessonRecord }> {
  return callAdminCourses(accessToken, { action: 'set_lesson_state', lessonId, ...patch });
}

export async function adminReorderLessons(
  accessToken: string,
  orderedIds: number[]
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, { action: 'reorder_lessons', orderedIds });
}

export async function adminDeleteLesson(
  accessToken: string,
  lessonId: number,
  confirmDependencyDelete = false
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, {
    action: 'delete_lesson',
    lessonId,
    confirmDependencyDelete,
  });
}

export async function adminUpsertTopic(
  accessToken: string,
  topic: {
    id?: number;
    lessonId: number;
    topicNumber?: number;
    title: string;
    publishStatus: ItemPublishStatus;
    isLocked: boolean;
    contentMarkdown?: string;
    mediaAssetId?: number | null;
  }
): Promise<{ topic: AdminTopicRecord }> {
  return callAdminCourses(accessToken, { action: 'upsert_topic', topic });
}

export async function adminSetTopicState(
  accessToken: string,
  topicId: number,
  patch: { publishStatus?: ItemPublishStatus; isLocked?: boolean }
): Promise<{ topic: AdminTopicRecord }> {
  return callAdminCourses(accessToken, { action: 'set_topic_state', topicId, ...patch });
}

export async function adminReorderTopics(
  accessToken: string,
  orderedIds: number[]
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, { action: 'reorder_topics', orderedIds });
}

export async function adminDeleteTopic(
  accessToken: string,
  topicId: number
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, { action: 'delete_topic', topicId });
}

export async function adminUpsertVideo(
  accessToken: string,
  video: {
    id?: number;
    lessonId: number;
    topicId?: number | null;
    title: string;
    description?: string;
    videoProvider: AdminVideoProvider;
    externalVideoId: string;
    durationSeconds?: number;
    isFreeOpen: boolean;
    isPublished: boolean;
  }
): Promise<{ video: AdminVideoRecord }> {
  return callAdminCourses(accessToken, { action: 'upsert_video', video });
}

export async function adminDeleteVideo(
  accessToken: string,
  videoId: number
): Promise<{ ok: true }> {
  return callAdminCourses(accessToken, { action: 'delete_video', videoId });
}
