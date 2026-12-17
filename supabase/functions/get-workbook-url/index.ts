import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireAdminUser,
  requireAuthenticatedUser,
} from "../_shared/common.ts";

interface WorkbookRequest {
  slug?: string;
  lessonId?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, 405, { error: "METHOD_NOT_ALLOWED" });
  }

  try {
    const body = (await req.json()) as WorkbookRequest;
    const slug = String(body.slug ?? "").trim();
    const lessonId = body.lessonId ? Number(body.lessonId) : null;

    if (!slug && (!lessonId || Number.isNaN(lessonId))) {
      return jsonResponse(req, 400, {
        error: "MISSING_IDENTIFIER",
        message: "Provide a workbook slug or lessonId.",
      });
    }

    const supabase = createServiceClient();

    let query = supabase
      .from("course_workbooks")
      .select(
        `
        id,
        slug,
        title,
        availability_state,
        is_active,
        lesson:course_lessons!inner(id, is_locked, is_active, publish_status),
        asset:media_assets(id, storage_bucket, storage_path, mime_type)
      `
      )
      .eq("is_active", true);

    query = slug ? query.eq("slug", slug) : query.eq("lesson_id", lessonId!);
    const { data: workbook, error } = await query.maybeSingle();

    if (error || !workbook) {
      return jsonResponse(req, 404, {
        error: "WORKBOOK_NOT_FOUND",
        message: "Requested workbook was not found.",
      });
    }

    const lesson = workbook.lesson as unknown as {
      id: number;
      is_locked: boolean;
      is_active: boolean;
      publish_status: string;
    };
    const asset = workbook.asset as unknown as {
      id: number;
      storage_bucket: string;
      storage_path: string;
      mime_type: string;
    } | null;

    const isPublishedForLearners =
      workbook.availability_state === "published" &&
      lesson.is_locked === false &&
      lesson.is_active === true &&
      lesson.publish_status === "published";

    if (isPublishedForLearners) {
      const learnerAuth = await requireAuthenticatedUser(req, supabase);
      if (!learnerAuth.ok) {
        return jsonResponse(req, 401, {
          error: "LOGIN_REQUIRED_FOR_WORKBOOK",
          message: "Please sign in with your email to download course workbooks.",
        });
      }
    } else {
      // Allow preview only for authenticated founder admins
      const adminAuth = await requireAdminUser(req, supabase);
      if (!adminAuth.ok) {
        return jsonResponse(req, 403, {
          error: "WORKBOOK_LOCKED",
          message: "This workbook is not published yet.",
        });
      }
    }

    if (!asset || asset.storage_bucket !== "documents" || !asset.storage_path) {
      return jsonResponse(req, 404, {
        error: "WORKBOOK_FILE_UNAVAILABLE",
        message: "Workbook PDF has not been uploaded yet.",
      });
    }

    const { data: signed, error: signedError } = await supabase.storage
      .from("documents")
      .createSignedUrl(asset.storage_path, 60, {
        download: `${workbook.slug}.pdf`,
      });

    if (signedError || !signed?.signedUrl) {
      return jsonResponse(req, 500, {
        error: "SIGNED_URL_FAILED",
        message: "Unable to create download URL.",
      });
    }

    return jsonResponse(req, 200, {
      slug: workbook.slug,
      title: workbook.title,
      signedUrl: signed.signedUrl,
      expiresInSeconds: 60,
    });
  } catch (err) {
    console.error("get-workbook-url unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to retrieve workbook download link.",
    });
  }
});
