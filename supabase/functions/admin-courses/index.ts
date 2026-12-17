import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireAdminUser,
  sanitizeAuditState,
} from "../_shared/common.ts";

type CoursePublishStatus = "draft" | "published" | "unpublished" | "archived";
type ItemPublishStatus = "draft" | "published" | "unpublished";
type VideoProvider = "youtube" | "cloudflare_stream" | "bunny" | "external_embed";

interface AdminCoursesRequest {
  action?:
    | "list"
    | "upsert_course"
    | "duplicate_course"
    | "set_course_state"
    | "reorder_courses"
    | "delete_course"
    | "upsert_lesson"
    | "set_lesson_state"
    | "reorder_lessons"
    | "delete_lesson"
    | "upsert_topic"
    | "set_topic_state"
    | "reorder_topics"
    | "delete_topic"
    | "upsert_video"
    | "delete_video";
  confirmDependencyDelete?: boolean;
  courseId?: number;
  lessonId?: number;
  topicId?: number;
  videoId?: number;
  orderedIds?: number[];
  course?: {
    id?: number;
    slug: string;
    title: string;
    description?: string;
    thumbnailAssetId?: number | null;
    sortOrder?: number;
    publishStatus?: CoursePublishStatus;
    isLocked?: boolean;
    isActive?: boolean;
  };
  lesson?: {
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
    publishStatus?: ItemPublishStatus;
    isLocked?: boolean;
    isActive?: boolean;
  };
  topic?: {
    id?: number;
    lessonId: number;
    topicNumber?: number;
    title: string;
    publishStatus?: ItemPublishStatus;
    isLocked?: boolean;
    contentMarkdown?: string;
    mediaAssetId?: number | null;
    isActive?: boolean;
  };
  video?: {
    id?: number;
    lessonId: number;
    topicId?: number | null;
    slug?: string;
    title: string;
    description?: string;
    videoProvider: VideoProvider;
    externalVideoId: string;
    durationSeconds?: number;
    sortOrder?: number;
    isFreeOpen?: boolean;
    isPublished?: boolean;
  };
  publishStatus?: string;
  isLocked?: boolean;
  statusLabel?: string;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COURSE_STATES = new Set<CoursePublishStatus>(["draft", "published", "unpublished", "archived"]);
const ITEM_STATES = new Set<ItemPublishStatus>(["draft", "published", "unpublished"]);
const VIDEO_PROVIDERS = new Set<VideoProvider>(["youtube", "cloudflare_stream", "bunny", "external_embed"]);

function toLessonDbStatus(status: ItemPublishStatus): "draft" | "published" {
  return status === "published" ? "published" : "draft";
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

async function writeAuditLog(
  supabase: ReturnType<typeof createServiceClient>,
  adminUserId: string,
  action: string,
  entityTable: string,
  entityId: string | number,
  previousState: Record<string, unknown>,
  newState: Record<string, unknown>,
  note = ""
) {
  await supabase.from("admin_audit_logs").insert({
    admin_user_id: adminUserId,
    admin_role: "founder",
    action,
    entity_table: entityTable,
    entity_id: String(entityId),
    previous_state: sanitizeAuditState(previousState),
    new_state: sanitizeAuditState(newState),
    note: note.slice(0, 500),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const supabase = createServiceClient();
    const auth = await requireAdminUser(req, supabase, ["founder"]);
    if (!auth.ok) {
      return auth.response;
    }

    const body = (await req.json().catch(() => ({}))) as AdminCoursesRequest;
    const action = body.action ?? "list";

    if (action === "list") {
      const [
        coursesRes,
        lessonsRes,
        topicsRes,
        videosRes,
        mediaRes,
        founderCountRes,
        auditLogsRes,
      ] = await Promise.all([
        supabase
          .from("courses")
          .select("id, slug, title, description, thumbnail_asset_id, sort_order, publish_status, is_locked, is_active, created_at, updated_at")
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true }),
        supabase
          .from("course_lessons")
          .select("*")
          .order("lesson_number", { ascending: true }),
        supabase
          .from("course_topics")
          .select("*")
          .order("lesson_id", { ascending: true })
          .order("topic_number", { ascending: true }),
        supabase
          .from("course_videos")
          .select("*")
          .order("lesson_id", { ascending: true })
          .order("sort_order", { ascending: true }),
        supabase
          .from("media_assets")
          .select("id, slug, asset_name, public_url, file_type, mime_type, alt_text, category")
          .eq("is_active", true)
          .neq("storage_bucket", "documents")
          .order("id", { ascending: true }),
        supabase
          .from("admin_users")
          .select("user_id", { count: "exact", head: true })
          .eq("role", "founder")
          .eq("is_active", true),
        supabase
          .from("admin_audit_logs")
          .select("id, admin_role, action, entity_table, entity_id, note, created_at")
          .order("created_at", { ascending: false })
          .limit(25),
      ]);

      const coursesSchemaReady = !coursesRes.error;
      if (lessonsRes.error) {
        return jsonResponse(req, 500, {
          error: "LESSONS_LOAD_FAILED",
          message: lessonsRes.error.message,
        });
      }

      return jsonResponse(req, 200, {
        schemaReady: coursesSchemaReady,
        courses: coursesSchemaReady ? (coursesRes.data ?? []) : [],
        lessons: lessonsRes.data ?? [],
        topics: topicsRes.data ?? [],
        videos: videosRes.data ?? [],
        mediaAssets: mediaRes.data ?? [],
        recentLogs: !auditLogsRes.error ? (auditLogsRes.data ?? []) : [],
        founderAccount: {
          userId: auth.userId,
          email: auth.email,
          role: "founder",
          totalActiveFounders: founderCountRes.count ?? 1,
          targetFounderEmail: "Admin@bfb.com",
        },
      });
    }

    if (action === "upsert_course") {
      const c = body.course;
      if (!c?.title?.trim()) {
        return jsonResponse(req, 400, { error: "INVALID_COURSE", message: "Course title is required." });
      }
      const cleanSlug = slugify(c.slug || c.title);
      if (!SLUG_RE.test(cleanSlug) || cleanSlug.length < 2) {
        return jsonResponse(req, 400, {
          error: "INVALID_SLUG",
          message: "Slug must contain lowercase letters, numbers, and hyphens.",
        });
      }
      const publishStatus = (c.publishStatus ?? "draft") as CoursePublishStatus;
      if (!COURSE_STATES.has(publishStatus)) {
        return jsonResponse(req, 400, { error: "INVALID_STATUS", message: "Invalid course publication status." });
      }

      if (c.id) {
        const { data: existing } = await supabase
          .from("courses")
          .select("*")
          .eq("id", c.id)
          .maybeSingle();

        const { data: updated, error } = await supabase
          .from("courses")
          .update({
            slug: cleanSlug,
            title: c.title.trim(),
            description: (c.description ?? "").trim(),
            thumbnail_asset_id: c.thumbnailAssetId ?? null,
            sort_order: Math.max(1, Number(c.sortOrder ?? existing?.sort_order ?? 1)),
            publish_status: publishStatus,
            is_locked: Boolean(c.isLocked),
            is_active: c.isActive !== undefined ? Boolean(c.isActive) : true,
          })
          .eq("id", c.id)
          .select("*")
          .single();

        if (error) {
          return jsonResponse(req, 400, { error: "COURSE_UPDATE_FAILED", message: error.message });
        }

        await writeAuditLog(supabase, auth.userId, "update_course", "courses", updated.id, existing ?? {}, updated);
        return jsonResponse(req, 200, { course: updated });
      }

      const { data: maxOrderRow } = await supabase
        .from("courses")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextOrder = Math.max(1, Number(c.sortOrder ?? ((maxOrderRow?.sort_order ?? 0) + 1)));
      const { data: inserted, error } = await supabase
        .from("courses")
        .insert({
          slug: cleanSlug,
          title: c.title.trim(),
          description: (c.description ?? "").trim(),
          thumbnail_asset_id: c.thumbnailAssetId ?? null,
          sort_order: nextOrder,
          publish_status: publishStatus,
          is_locked: Boolean(c.isLocked ?? true),
          is_active: c.isActive !== undefined ? Boolean(c.isActive) : true,
        })
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "COURSE_CREATE_FAILED", message: error.message });
      }

      await writeAuditLog(supabase, auth.userId, "create_course", "courses", inserted.id, {}, inserted);
      return jsonResponse(req, 200, { course: inserted });
    }

    if (action === "set_course_state") {
      if (!body.courseId) {
        return jsonResponse(req, 400, { error: "MISSING_COURSE_ID" });
      }
      const { data: existing } = await supabase.from("courses").select("*").eq("id", body.courseId).single();
      if (!existing) {
        return jsonResponse(req, 404, { error: "COURSE_NOT_FOUND" });
      }
      const patch: Record<string, unknown> = {};
      if (body.publishStatus !== undefined) {
        if (!COURSE_STATES.has(body.publishStatus as CoursePublishStatus)) {
          return jsonResponse(req, 400, { error: "INVALID_STATUS" });
        }
        patch.publish_status = body.publishStatus;
      }
      if (body.isLocked !== undefined) {
        patch.is_locked = Boolean(body.isLocked);
      }

      const { data: updated, error } = await supabase
        .from("courses")
        .update(patch)
        .eq("id", body.courseId)
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "COURSE_STATE_UPDATE_FAILED", message: error.message });
      }

      await writeAuditLog(supabase, auth.userId, "set_course_state", "courses", body.courseId, existing, updated);
      return jsonResponse(req, 200, { course: updated });
    }

    if (action === "duplicate_course") {
      if (!body.courseId) {
        return jsonResponse(req, 400, { error: "MISSING_COURSE_ID" });
      }
      const { data: source } = await supabase.from("courses").select("*").eq("id", body.courseId).single();
      if (!source) {
        return jsonResponse(req, 404, { error: "COURSE_NOT_FOUND" });
      }

      const suffix = Date.now().toString(36).slice(-4);
      const copySlug = `${source.slug.slice(0, 90)}-copy-${suffix}`;
      const { data: maxOrderRow } = await supabase
        .from("courses")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data: copiedCourse, error: copyCourseErr } = await supabase
        .from("courses")
        .insert({
          slug: copySlug,
          title: `${source.title} (Copy)`,
          description: source.description ?? "",
          thumbnail_asset_id: source.thumbnail_asset_id ?? null,
          sort_order: (maxOrderRow?.sort_order ?? 1) + 1,
          publish_status: "draft",
          is_locked: true,
          is_active: true,
        })
        .select("*")
        .single();

      if (copyCourseErr || !copiedCourse) {
        return jsonResponse(req, 400, { error: "DUPLICATE_FAILED", message: copyCourseErr?.message });
      }

      const { data: sourceLessons } = await supabase
        .from("course_lessons")
        .select("*")
        .eq("course_id", source.id)
        .order("lesson_number", { ascending: true });

      const { data: globalMaxRow } = await supabase
        .from("course_lessons")
        .select("lesson_number")
        .order("lesson_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      let nextGlobalNum = (globalMaxRow?.lesson_number ?? 0) + 1;

      const lessonIdMap = new Map<number, number>();
      for (const lesson of sourceLessons ?? []) {
        const assignedNum = nextGlobalNum++;
        const baseSlug = lesson.slug ? `${copySlug}-${lesson.slug}` : `${copySlug}-lesson-${assignedNum}`;
        const { data: insertedLesson } = await supabase
          .from("course_lessons")
          .insert({
            course_id: copiedCourse.id,
            lesson_number: assignedNum,
            slug: slugify(baseSlug),
            title: lesson.title,
            description: lesson.description,
            content_markdown: lesson.content_markdown ?? "",
            is_locked: lesson.is_locked,
            status_label: lesson.status_label,
            has_workbook: lesson.has_workbook,
            thumbnail_asset_id: lesson.thumbnail_asset_id,
            publish_status: "draft",
            is_active: lesson.is_active,
          })
          .select("id")
          .single();

        if (insertedLesson) {
          lessonIdMap.set(lesson.id, insertedLesson.id);
        }
      }

      for (const [oldLessonId, newLessonId] of lessonIdMap.entries()) {
        const { data: topics } = await supabase
          .from("course_topics")
          .select("*")
          .eq("lesson_id", oldLessonId)
          .order("topic_number", { ascending: true });

        if (topics && topics.length > 0) {
          await supabase.from("course_topics").insert(
            topics.map((t) => ({
              lesson_id: newLessonId,
              topic_number: t.topic_number,
              title: t.title,
              publish_status: t.publish_status ?? "draft",
              is_locked: t.is_locked,
              content_markdown: t.content_markdown ?? "",
              media_asset_id: t.media_asset_id ?? null,
              is_active: t.is_active,
            }))
          );
        }
      }

      await writeAuditLog(
        supabase,
        auth.userId,
        "duplicate_course",
        "courses",
        copiedCourse.id,
        { sourceCourseId: source.id },
        { copiedCourseId: copiedCourse.id, clonedLessons: lessonIdMap.size }
      );
      return jsonResponse(req, 200, { course: copiedCourse });
    }

    if (action === "reorder_courses") {
      const ids = body.orderedIds ?? [];
      for (let i = 0; i < ids.length; i++) {
        await supabase.from("courses").update({ sort_order: i + 1 }).eq("id", ids[i]);
      }
      await writeAuditLog(supabase, auth.userId, "reorder_courses", "courses", "batch", {}, { orderedIds: ids });
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "delete_course") {
      if (!body.courseId) {
        return jsonResponse(req, 400, { error: "MISSING_COURSE_ID" });
      }
      const { data: existing } = await supabase.from("courses").select("*").eq("id", body.courseId).single();
      if (!existing) {
        return jsonResponse(req, 404, { error: "COURSE_NOT_FOUND" });
      }

      const { count: lessonCount } = await supabase
        .from("course_lessons")
        .select("id", { count: "exact", head: true })
        .eq("course_id", body.courseId);

      if ((lessonCount ?? 0) > 0 && !body.confirmDependencyDelete) {
        return jsonResponse(req, 409, {
          error: "COURSE_HAS_DEPENDENCIES",
          lessonCount: lessonCount ?? 0,
          message: `This course still contains ${lessonCount} lesson(s). Confirm cascade deletion or move/delete lessons first.`,
        });
      }

      if ((lessonCount ?? 0) > 0) {
        const { data: lessonRows } = await supabase
          .from("course_lessons")
          .select("id")
          .eq("course_id", body.courseId);

        const lessonIds = (lessonRows ?? []).map((r) => r.id);
        if (lessonIds.length > 0) {
          await supabase.from("course_videos").delete().in("lesson_id", lessonIds);
          await supabase.from("course_workbooks").delete().in("lesson_id", lessonIds);
          await supabase.from("course_topics").delete().in("lesson_id", lessonIds);
          await supabase.from("course_lessons").delete().in("id", lessonIds);
        }
      }

      const { error: delErr } = await supabase.from("courses").delete().eq("id", body.courseId);
      if (delErr) {
        return jsonResponse(req, 400, { error: "COURSE_DELETE_FAILED", message: delErr.message });
      }

      await writeAuditLog(
        supabase,
        auth.userId,
        "delete_course",
        "courses",
        body.courseId,
        existing,
        { deleted: true, deletedLessonsCount: lessonCount ?? 0 }
      );
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "upsert_lesson") {
      const l = body.lesson;
      if (!l?.title?.trim() || !l.courseId) {
        return jsonResponse(req, 400, { error: "INVALID_LESSON", message: "Course and lesson title are required." });
      }
      const publishStatus = (l.publishStatus ?? "draft") as ItemPublishStatus;
      if (!ITEM_STATES.has(publishStatus)) {
        return jsonResponse(req, 400, { error: "INVALID_STATUS" });
      }

      if (l.id) {
        const { data: existing } = await supabase.from("course_lessons").select("*").eq("id", l.id).single();
        const { data: updated, error } = await supabase
          .from("course_lessons")
          .update({
            course_id: l.courseId,
            lesson_number: Math.max(1, Number(l.lessonNumber ?? existing?.lesson_number ?? 1)),
            slug: slugify(l.slug || existing?.slug || l.title),
            title: l.title.trim(),
            description: (l.description ?? "").trim(),
            content_markdown: l.contentMarkdown ?? existing?.content_markdown ?? "",
            status_label: (l.statusLabel ?? existing?.status_label ?? "Coming soon").trim(),
            has_workbook: l.hasWorkbook !== undefined ? Boolean(l.hasWorkbook) : existing?.has_workbook ?? false,
            thumbnail_asset_id: l.thumbnailAssetId !== undefined ? l.thumbnailAssetId : existing?.thumbnail_asset_id ?? null,
            publish_status: toLessonDbStatus(publishStatus),
            is_locked: Boolean(l.isLocked),
            is_active: l.isActive !== undefined ? Boolean(l.isActive) : true,
          })
          .eq("id", l.id)
          .select("*")
          .single();

        if (error) {
          return jsonResponse(req, 400, { error: "LESSON_UPDATE_FAILED", message: error.message });
        }
        await writeAuditLog(supabase, auth.userId, "update_lesson", "course_lessons", l.id, existing ?? {}, updated);
        return jsonResponse(req, 200, { lesson: updated });
      }

      const { data: maxRow } = await supabase
        .from("course_lessons")
        .select("lesson_number")
        .order("lesson_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      let nextNum = Math.max(1, Number(l.lessonNumber ?? ((maxRow?.lesson_number ?? 0) + 1)));
      if (l.lessonNumber !== undefined) {
        const { data: conflict } = await supabase
          .from("course_lessons")
          .select("id")
          .eq("lesson_number", nextNum)
          .maybeSingle();
        if (conflict) {
          nextNum = (maxRow?.lesson_number ?? 0) + 1;
        }
      }
      const rawSlug = slugify(l.slug || `lesson-${String(nextNum).padStart(2, "0")}-${l.title}`);
      const { data: slugConflict } = await supabase
        .from("course_lessons")
        .select("id")
        .eq("slug", rawSlug)
        .maybeSingle();
      const cleanSlug = slugConflict ? slugify(`c${l.courseId}-${rawSlug}-${nextNum}`) : rawSlug;

      const { data: inserted, error } = await supabase
        .from("course_lessons")
        .insert({
          course_id: l.courseId,
          lesson_number: nextNum,
          slug: cleanSlug,
          title: l.title.trim(),
          description: (l.description ?? "").trim(),
          content_markdown: l.contentMarkdown ?? "",
          status_label: (l.statusLabel ?? "Coming soon").trim(),
          has_workbook: Boolean(l.hasWorkbook ?? false),
          thumbnail_asset_id: l.thumbnailAssetId ?? null,
          publish_status: toLessonDbStatus(publishStatus),
          is_locked: Boolean(l.isLocked ?? true),
          is_active: l.isActive !== undefined ? Boolean(l.isActive) : true,
        })
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "LESSON_CREATE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "create_lesson", "course_lessons", inserted.id, {}, inserted);
      return jsonResponse(req, 200, { lesson: inserted });
    }

    if (action === "set_lesson_state") {
      if (!body.lessonId) {
        return jsonResponse(req, 400, { error: "MISSING_LESSON_ID" });
      }
      const { data: existing } = await supabase.from("course_lessons").select("*").eq("id", body.lessonId).single();
      if (!existing) {
        return jsonResponse(req, 404, { error: "LESSON_NOT_FOUND" });
      }
      const patch: Record<string, unknown> = {};
      if (body.publishStatus !== undefined) {
        if (!ITEM_STATES.has(body.publishStatus as ItemPublishStatus)) {
          return jsonResponse(req, 400, { error: "INVALID_STATUS" });
        }
        patch.publish_status = toLessonDbStatus(body.publishStatus as ItemPublishStatus);
      }
      if (body.isLocked !== undefined) {
        patch.is_locked = Boolean(body.isLocked);
      }
      if (body.statusLabel !== undefined) {
        patch.status_label = body.statusLabel.trim();
      }

      const { data: updated, error } = await supabase
        .from("course_lessons")
        .update(patch)
        .eq("id", body.lessonId)
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "LESSON_STATE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "set_lesson_state", "course_lessons", body.lessonId, existing, updated);
      return jsonResponse(req, 200, { lesson: updated });
    }

    if (action === "reorder_lessons") {
      const ids = body.orderedIds ?? [];
      if (ids.length === 0) {
        return jsonResponse(req, 200, { ok: true });
      }
      const { data: existingRows } = await supabase
        .from("course_lessons")
        .select("id, lesson_number")
        .in("id", ids);
      const slotPool = (existingRows ?? [])
        .map((r) => Number(r.lesson_number))
        .sort((a, b) => a - b);

      for (let i = 0; i < ids.length; i++) {
        await supabase.from("course_lessons").update({ lesson_number: 100000 + i + 1 }).eq("id", ids[i]);
      }
      for (let i = 0; i < ids.length; i++) {
        const assigned = slotPool[i] ?? (i + 1);
        await supabase.from("course_lessons").update({ lesson_number: assigned }).eq("id", ids[i]);
      }
      await writeAuditLog(supabase, auth.userId, "reorder_lessons", "course_lessons", "batch", {}, { orderedIds: ids });
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "delete_lesson") {
      if (!body.lessonId) {
        return jsonResponse(req, 400, { error: "MISSING_LESSON_ID" });
      }
      const { count: topicCount } = await supabase
        .from("course_topics")
        .select("id", { count: "exact", head: true })
        .eq("lesson_id", body.lessonId);

      if ((topicCount ?? 0) > 0 && !body.confirmDependencyDelete) {
        return jsonResponse(req, 409, {
          error: "LESSON_HAS_TOPICS",
          topicCount: topicCount ?? 0,
          message: `This lesson has ${topicCount} topic(s). Confirm deletion to remove all nested topics and videos.`,
        });
      }

      await supabase.from("course_videos").delete().eq("lesson_id", body.lessonId);
      await supabase.from("course_workbooks").delete().eq("lesson_id", body.lessonId);
      await supabase.from("course_topics").delete().eq("lesson_id", body.lessonId);
      const { error } = await supabase.from("course_lessons").delete().eq("id", body.lessonId);
      if (error) {
        return jsonResponse(req, 400, { error: "LESSON_DELETE_FAILED", message: error.message });
      }

      await writeAuditLog(supabase, auth.userId, "delete_lesson", "course_lessons", body.lessonId, {}, { deleted: true });
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "upsert_topic") {
      const t = body.topic;
      if (!t?.title?.trim() || !t.lessonId) {
        return jsonResponse(req, 400, { error: "INVALID_TOPIC", message: "Lesson and topic title are required." });
      }
      const publishStatus = (t.publishStatus ?? "published") as ItemPublishStatus;
      if (!ITEM_STATES.has(publishStatus)) {
        return jsonResponse(req, 400, { error: "INVALID_STATUS" });
      }

      if (t.id) {
        const { data: existing } = await supabase.from("course_topics").select("*").eq("id", t.id).single();
        const { data: updated, error } = await supabase
          .from("course_topics")
          .update({
            lesson_id: t.lessonId,
            topic_number: Math.max(1, Number(t.topicNumber ?? existing?.topic_number ?? 1)),
            title: t.title.trim(),
            publish_status: publishStatus,
            is_locked: Boolean(t.isLocked),
            content_markdown: t.contentMarkdown ?? existing?.content_markdown ?? "",
            media_asset_id: t.mediaAssetId !== undefined ? t.mediaAssetId : existing?.media_asset_id ?? null,
            is_active: t.isActive !== undefined ? Boolean(t.isActive) : true,
          })
          .eq("id", t.id)
          .select("*")
          .single();

        if (error) {
          return jsonResponse(req, 400, { error: "TOPIC_UPDATE_FAILED", message: error.message });
        }
        await writeAuditLog(supabase, auth.userId, "update_topic", "course_topics", t.id, existing ?? {}, updated);
        return jsonResponse(req, 200, { topic: updated });
      }

      const { data: maxRow } = await supabase
        .from("course_topics")
        .select("topic_number")
        .eq("lesson_id", t.lessonId)
        .order("topic_number", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextNum = Math.max(1, Number(t.topicNumber ?? ((maxRow?.topic_number ?? 0) + 1)));
      const { data: inserted, error } = await supabase
        .from("course_topics")
        .insert({
          lesson_id: t.lessonId,
          topic_number: nextNum,
          title: t.title.trim(),
          publish_status: publishStatus,
          is_locked: Boolean(t.isLocked ?? true),
          content_markdown: t.contentMarkdown ?? "",
          media_asset_id: t.mediaAssetId ?? null,
          is_active: t.isActive !== undefined ? Boolean(t.isActive) : true,
        })
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "TOPIC_CREATE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "create_topic", "course_topics", inserted.id, {}, inserted);
      return jsonResponse(req, 200, { topic: inserted });
    }

    if (action === "set_topic_state") {
      if (!body.topicId) {
        return jsonResponse(req, 400, { error: "MISSING_TOPIC_ID" });
      }
      const { data: existing } = await supabase.from("course_topics").select("*").eq("id", body.topicId).single();
      if (!existing) {
        return jsonResponse(req, 404, { error: "TOPIC_NOT_FOUND" });
      }
      const patch: Record<string, unknown> = {};
      if (body.publishStatus !== undefined) {
        if (!ITEM_STATES.has(body.publishStatus as ItemPublishStatus)) {
          return jsonResponse(req, 400, { error: "INVALID_STATUS" });
        }
        patch.publish_status = toLessonDbStatus(body.publishStatus as ItemPublishStatus);
      }
      if (body.isLocked !== undefined) {
        patch.is_locked = Boolean(body.isLocked);
      }

      const { data: updated, error } = await supabase
        .from("course_topics")
        .update(patch)
        .eq("id", body.topicId)
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "TOPIC_STATE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "set_topic_state", "course_topics", body.topicId, existing, updated);
      return jsonResponse(req, 200, { topic: updated });
    }

    if (action === "reorder_topics") {
      const ids = body.orderedIds ?? [];
      for (let i = 0; i < ids.length; i++) {
        await supabase.from("course_topics").update({ topic_number: 10000 + i + 1 }).eq("id", ids[i]);
      }
      for (let i = 0; i < ids.length; i++) {
        await supabase.from("course_topics").update({ topic_number: i + 1 }).eq("id", ids[i]);
      }
      await writeAuditLog(supabase, auth.userId, "reorder_topics", "course_topics", "batch", {}, { orderedIds: ids });
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "delete_topic") {
      if (!body.topicId) {
        return jsonResponse(req, 400, { error: "MISSING_TOPIC_ID" });
      }
      await supabase.from("course_videos").update({ topic_id: null }).eq("topic_id", body.topicId);
      const { error } = await supabase.from("course_topics").delete().eq("id", body.topicId);
      if (error) {
        return jsonResponse(req, 400, { error: "TOPIC_DELETE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "delete_topic", "course_topics", body.topicId, {}, { deleted: true });
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === "upsert_video") {
      const v = body.video;
      if (!v?.title?.trim() || !v.lessonId || !v.externalVideoId?.trim()) {
        return jsonResponse(req, 400, {
          error: "INVALID_VIDEO",
          message: "Lesson, title, and external video ID or URL are required.",
        });
      }
      if (!VIDEO_PROVIDERS.has(v.videoProvider)) {
        return jsonResponse(req, 400, { error: "INVALID_PROVIDER", message: "Unsupported video provider." });
      }

      if (v.id) {
        const { data: updated, error } = await supabase
          .from("course_videos")
          .update({
            lesson_id: v.lessonId,
            topic_id: v.topicId ?? null,
            title: v.title.trim(),
            description: (v.description ?? "").trim(),
            video_provider: v.videoProvider,
            external_video_id: v.externalVideoId.trim(),
            duration_seconds: Math.max(0, Number(v.durationSeconds ?? 0)),
            is_free_open: v.isFreeOpen !== undefined ? Boolean(v.isFreeOpen) : true,
            is_published: v.isPublished !== undefined ? Boolean(v.isPublished) : false,
          })
          .eq("id", v.id)
          .select("*")
          .single();

        if (error) {
          return jsonResponse(req, 400, { error: "VIDEO_UPDATE_FAILED", message: error.message });
        }
        await writeAuditLog(supabase, auth.userId, "update_video", "course_videos", v.id, {}, updated);
        return jsonResponse(req, 200, { video: updated });
      }

      const { data: maxRow } = await supabase
        .from("course_videos")
        .select("sort_order")
        .eq("lesson_id", v.lessonId)
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextOrder = Math.max(1, Number(v.sortOrder ?? ((maxRow?.sort_order ?? 0) + 1)));
      const cleanSlug = slugify(v.slug || `${v.lessonId}-${nextOrder}-${v.title}`);
      const { data: inserted, error } = await supabase
        .from("course_videos")
        .insert({
          lesson_id: v.lessonId,
          topic_id: v.topicId ?? null,
          slug: `${cleanSlug}-${Date.now().toString(36).slice(-3)}`,
          title: v.title.trim(),
          description: (v.description ?? "").trim(),
          video_provider: v.videoProvider,
          external_video_id: v.externalVideoId.trim(),
          duration_seconds: Math.max(0, Number(v.durationSeconds ?? 0)),
          sort_order: nextOrder,
          is_free_open: v.isFreeOpen !== undefined ? Boolean(v.isFreeOpen) : true,
          is_published: v.isPublished !== undefined ? Boolean(v.isPublished) : false,
        })
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "VIDEO_CREATE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "create_video", "course_videos", inserted.id, {}, inserted);
      return jsonResponse(req, 200, { video: inserted });
    }

    if (action === "delete_video") {
      if (!body.videoId) {
        return jsonResponse(req, 400, { error: "MISSING_VIDEO_ID" });
      }
      const { error } = await supabase.from("course_videos").delete().eq("id", body.videoId);
      if (error) {
        return jsonResponse(req, 400, { error: "VIDEO_DELETE_FAILED", message: error.message });
      }
      await writeAuditLog(supabase, auth.userId, "delete_video", "course_videos", body.videoId, {}, { deleted: true });
      return jsonResponse(req, 200, { ok: true });
    }

    return jsonResponse(req, 400, { error: "UNKNOWN_ACTION", message: `Unsupported action: ${action}` });
  } catch (err) {
    console.error("admin-courses unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unexpected error managing course library.",
    });
  }
});
