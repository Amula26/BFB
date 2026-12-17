import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireAuthenticatedUser,
} from "../_shared/common.ts";

interface ManageProgressRequest {
  action?:
    | "set_lesson_status"
    | "toggle_topic"
    | "set_last_position"
    | "reset_lesson"
    | "reset_all";
  lessonId?: number;
  topicId?: number;
  status?: "not_started" | "in_progress" | "completed";
  isCompleted?: boolean;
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
    const auth = await requireAuthenticatedUser(req, supabase);
    if (!auth.ok) {
      return auth.response;
    }

    const body = (await req.json().catch(() => ({}))) as ManageProgressRequest;
    const action = body.action;
    const userId = auth.user.id;
    const nowIso = new Date().toISOString();

    if (action === "reset_all") {
      const [lessonDel, topicDel, videoDel] = await Promise.all([
        supabase.from("learner_lesson_progress").delete().eq("user_id", userId),
        supabase.from("learner_topic_progress").delete().eq("user_id", userId),
        supabase.from("learner_video_progress").delete().eq("user_id", userId),
      ]);

      const err = lessonDel.error || topicDel.error || videoDel.error;
      if (err) {
        return jsonResponse(req, 500, {
          error: "RESET_FAILED",
          message: "Could not reset learning progress.",
        });
      }

      return jsonResponse(req, 200, { resetScope: "all" });
    }

    const lessonId = Number(body.lessonId);
    if (!lessonId || Number.isNaN(lessonId)) {
      return jsonResponse(req, 400, {
        error: "INVALID_LESSON_ID",
        message: "Provide a valid lessonId.",
      });
    }

    const { data: lessonRow } = await supabase
      .from("course_lessons")
      .select("id")
      .eq("id", lessonId)
      .eq("publish_status", "published")
      .maybeSingle();

    if (!lessonRow) {
      return jsonResponse(req, 404, {
        error: "LESSON_NOT_FOUND",
        message: "Requested course lesson does not exist.",
      });
    }

    if (action === "reset_lesson") {
      const { data: videoRows } = await supabase
        .from("course_videos")
        .select("id")
        .eq("lesson_id", lessonId);

      const videoIds = (videoRows ?? []).map((v) => v.id);

      await Promise.all([
        supabase
          .from("learner_lesson_progress")
          .delete()
          .eq("user_id", userId)
          .eq("lesson_id", lessonId),
        supabase
          .from("learner_topic_progress")
          .delete()
          .eq("user_id", userId)
          .eq("lesson_id", lessonId),
        ...(videoIds.length > 0
          ? [
              supabase
                .from("learner_video_progress")
                .delete()
                .eq("user_id", userId)
                .in("video_id", videoIds),
            ]
          : []),
      ]);

      return jsonResponse(req, 200, { resetScope: "lesson", lessonId });
    }

    if (action === "set_lesson_status") {
      const status = body.status;
      if (status !== "not_started" && status !== "in_progress" && status !== "completed") {
        return jsonResponse(req, 400, {
          error: "INVALID_STATUS",
          message: "Lesson status must be not_started, in_progress, or completed.",
        });
      }

      if (status === "not_started") {
        await supabase
          .from("learner_lesson_progress")
          .delete()
          .eq("user_id", userId)
          .eq("lesson_id", lessonId);

        await supabase
          .from("learner_topic_progress")
          .delete()
          .eq("user_id", userId)
          .eq("lesson_id", lessonId);

        return jsonResponse(req, 200, { lessonId, status: "not_started" });
      }

      const { data: saved, error: upsertError } = await supabase
        .from("learner_lesson_progress")
        .upsert(
          {
            user_id: userId,
            lesson_id: lessonId,
            status,
            completed_at: status === "completed" ? nowIso : null,
            last_activity_at: nowIso,
          },
          { onConflict: "user_id,lesson_id" }
        )
        .select("lesson_id, status, last_topic_id, completed_at, last_activity_at")
        .single();

      if (upsertError) {
        return jsonResponse(req, 500, {
          error: "PROGRESS_SAVE_FAILED",
          message: "Unable to save lesson progress.",
        });
      }

      return jsonResponse(req, 200, { progress: saved });
    }

    const topicId = Number(body.topicId);
    if (!topicId || Number.isNaN(topicId)) {
      return jsonResponse(req, 400, {
        error: "INVALID_TOPIC_ID",
        message: "Provide a valid topicId.",
      });
    }

    const { data: topicRow } = await supabase
      .from("course_topics")
      .select("id, lesson_id")
      .eq("id", topicId)
      .eq("lesson_id", lessonId)
      .maybeSingle();

    if (!topicRow) {
      return jsonResponse(req, 404, {
        error: "TOPIC_NOT_FOUND",
        message: "Selected topic does not belong to this lesson.",
      });
    }

    if (action === "set_last_position") {
      const { data: existingLesson } = await supabase
        .from("learner_lesson_progress")
        .select("status, completed_at")
        .eq("user_id", userId)
        .eq("lesson_id", lessonId)
        .maybeSingle();

      const nextStatus = existingLesson?.status === "completed" ? "completed" : "in_progress";

      const { data: saved, error } = await supabase
        .from("learner_lesson_progress")
        .upsert(
          {
            user_id: userId,
            lesson_id: lessonId,
            status: nextStatus,
            last_topic_id: topicId,
            completed_at: existingLesson?.completed_at ?? null,
            last_activity_at: nowIso,
          },
          { onConflict: "user_id,lesson_id" }
        )
        .select("lesson_id, status, last_topic_id, completed_at, last_activity_at")
        .single();

      if (error) {
        return jsonResponse(req, 500, { error: "POSITION_SAVE_FAILED" });
      }

      return jsonResponse(req, 200, { progress: saved });
    }

    if (action === "toggle_topic") {
      const isCompleted = body.isCompleted === true;

      const { error: topicError } = await supabase.from("learner_topic_progress").upsert(
        {
          user_id: userId,
          lesson_id: lessonId,
          topic_id: topicId,
          is_completed: isCompleted,
          completed_at: isCompleted ? nowIso : null,
        },
        { onConflict: "user_id,topic_id" }
      );

      if (topicError) {
        return jsonResponse(req, 500, {
          error: "TOPIC_PROGRESS_FAILED",
          message: "Could not save topic completion.",
        });
      }

      // Compute lesson auto-status based on all topics in the lesson
      const [{ count: totalLessonTopics }, { count: completedLessonTopics }] = await Promise.all([
        supabase
          .from("course_topics")
          .select("id", { count: "exact", head: true })
          .eq("lesson_id", lessonId),
        supabase
          .from("learner_topic_progress")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("lesson_id", lessonId)
          .eq("is_completed", true),
      ]);

      const total = totalLessonTopics ?? 0;
      const done = completedLessonTopics ?? 0;
      const derivedStatus =
        total > 0 && done >= total ? "completed" : done > 0 ? "in_progress" : "not_started";

      const { data: lessonSaved } = await supabase
        .from("learner_lesson_progress")
        .upsert(
          {
            user_id: userId,
            lesson_id: lessonId,
            status: derivedStatus,
            last_topic_id: topicId,
            completed_at: derivedStatus === "completed" ? nowIso : null,
            last_activity_at: nowIso,
          },
          { onConflict: "user_id,lesson_id" }
        )
        .select("lesson_id, status, last_topic_id, completed_at, last_activity_at")
        .single();

      return jsonResponse(req, 200, {
        topicId,
        isCompleted,
        lessonProgress: lessonSaved,
      });
    }

    return jsonResponse(req, 400, {
      error: "INVALID_ACTION",
      message: "Unsupported progress action.",
    });
  } catch (err) {
    console.error("manage-progress unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to save learning progress right now.",
    });
  }
});
