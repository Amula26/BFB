import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  generateRandomCode,
  getLocalDateString,
  jsonResponse,
  requireAuthenticatedUser,
  sha256Hex,
} from "../_shared/common.ts";

interface IssueCertificateRequest {
  courseSlug?: string;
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

    const body = (await req.json().catch(() => ({}))) as IssueCertificateRequest;
    const courseSlug =
      String(body.courseSlug ?? "build-from-base-foundations").trim() ||
      "build-from-base-foundations";

    const { data: existingCert } = await supabase
      .from("course_certificates")
      .select("id, certificate_code, recipient_name, course_slug, total_videos_completed, issued_at")
      .eq("user_id", auth.user.id)
      .eq("course_slug", courseSlug)
      .is("revoked_at", null)
      .maybeSingle();

    if (existingCert) {
      return jsonResponse(req, 200, {
        certificate: existingCert,
        alreadyIssued: true,
      });
    }

    const { data: publishedVideos, error: videosError } = await supabase
      .from("course_videos")
      .select("id")
      .eq("is_published", true);

    if (videosError) {
      return jsonResponse(req, 500, {
        error: "VIDEO_QUERY_FAILED",
        message: "Could not verify course curriculum status.",
      });
    }

    const totalPublished = publishedVideos?.length ?? 0;
    if (totalPublished === 0) {
      return jsonResponse(req, 409, {
        error: "CURRICULUM_NOT_PUBLISHED",
        message:
          "Course video lessons are currently in production. Certificates unlock once all published videos are completed.",
      });
    }

    const publishedIds = new Set((publishedVideos ?? []).map((v) => v.id));

    const { data: completedRows, error: progressError } = await supabase
      .from("learner_video_progress")
      .select("video_id")
      .eq("user_id", auth.user.id)
      .eq("is_completed", true);

    if (progressError) {
      return jsonResponse(req, 500, {
        error: "PROGRESS_QUERY_FAILED",
        message: "Could not verify your completed video progress.",
      });
    }

    const completedPublishedCount = (completedRows ?? []).filter((r) =>
      publishedIds.has(r.video_id)
    ).length;

    if (completedPublishedCount < totalPublished) {
      return jsonResponse(req, 409, {
        error: "COURSE_INCOMPLETE",
        message: `Complete all ${totalPublished} published videos first (${completedPublishedCount}/${totalPublished} completed).`,
      });
    }

    const { data: profile } = await supabase
      .from("learner_profiles")
      .select("display_name, email")
      .eq("user_id", auth.user.id)
      .maybeSingle();

    const recipientName =
      profile?.display_name?.trim() ||
      profile?.email?.split("@")[0] ||
      auth.user.email?.split("@")[0] ||
      "Build From BASE Learner";

    const dateStamp = getLocalDateString(new Date(), "Asia/Kolkata").replace(/-/g, "");
    const certificateCode = `BFB-CERT-${dateStamp}-${generateRandomCode(6)}`;
    const verificationHash = await sha256Hex(
      `${certificateCode}:${auth.user.id}:${courseSlug}:${totalPublished}`
    );

    const { data: issuedCert, error: insertError } = await supabase
      .from("course_certificates")
      .insert({
        user_id: auth.user.id,
        course_slug: courseSlug,
        recipient_name: recipientName,
        certificate_code: certificateCode,
        total_videos_completed: completedPublishedCount,
        verification_hash: verificationHash,
      })
      .select("id, certificate_code, recipient_name, course_slug, total_videos_completed, issued_at")
      .single();

    if (insertError || !issuedCert) {
      return jsonResponse(req, 500, {
        error: "CERTIFICATE_ISSUE_FAILED",
        message: "Could not issue completion certificate right now.",
      });
    }

    return jsonResponse(req, 200, {
      certificate: issuedCert,
      alreadyIssued: false,
    });
  } catch (err) {
    console.error("issue-certificate unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unexpected error issuing completion certificate.",
    });
  }
});
