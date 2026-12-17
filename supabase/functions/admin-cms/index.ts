import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireAdminUser,
} from "../_shared/common.ts";

const WRITABLE_TABLES = new Set([
  "site_settings",
  "navigation_items",
  "social_links",
  "hero_trust_benefits",
  "products",
  "product_screenshots",
  "work_process_stages",
  "consulting_topics",
  "booking_steps",
  "founder_profile",
  "founder_bio_paragraphs",
  "founder_social_profiles",
  "course_lessons",
  "course_topics",
  "course_videos",
  "course_workbooks",
  "course_certificates",
  "learner_profiles",
  "footer_links",
  "media_assets",
]);

const SINGLETON_TABLES = new Set(["site_settings", "founder_profile"]);

interface AdminCmsRequest {
  action?: "list" | "upsert" | "update" | "set_publish_status" | "delete";
  table?: string;
  id?: number;
  payload?: Record<string, unknown>;
  publishStatus?: "draft" | "published";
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
    const auth = await requireAdminUser(req, supabase);
    if (!auth.ok) {
      return auth.response;
    }

    const body = (await req.json()) as AdminCmsRequest;
    const action = body.action;
    const table = String(body.table ?? "").trim();

    if (!WRITABLE_TABLES.has(table)) {
      return jsonResponse(req, 400, {
        error: "INVALID_TABLE",
        message: "Target table is not managed by admin-cms.",
      });
    }

    if (action === "list") {
      const { data, error } = await supabase.from(table).select("*").order("id", { ascending: true });
      if (error) {
        return jsonResponse(req, 500, { error: "QUERY_FAILED", message: error.message });
      }
      return jsonResponse(req, 200, { rows: data ?? [] });
    }

    if (action === "update") {
      if (!body.payload || typeof body.payload !== "object") {
        return jsonResponse(req, 400, { error: "INVALID_PAYLOAD" });
      }
      const targetId = SINGLETON_TABLES.has(table) ? 1 : Number(body.id);
      if (!targetId || Number.isNaN(targetId)) {
        return jsonResponse(req, 400, { error: "MISSING_ID" });
      }
      const { data, error } = await supabase
        .from(table)
        .update(body.payload)
        .eq("id", targetId)
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "UPDATE_FAILED", message: error.message });
      }
      return jsonResponse(req, 200, { row: data });
    }

    if (action === "upsert") {
      if (SINGLETON_TABLES.has(table)) {
        return jsonResponse(req, 400, {
          error: "SINGLETON_USE_UPDATE",
          message: "Use action 'update' for singleton tables.",
        });
      }
      if (!body.payload || typeof body.payload !== "object") {
        return jsonResponse(req, 400, { error: "INVALID_PAYLOAD" });
      }
      const { data, error } = await supabase.from(table).upsert(body.payload).select("*").single();
      if (error) {
        return jsonResponse(req, 400, { error: "UPSERT_FAILED", message: error.message });
      }
      return jsonResponse(req, 200, { row: data });
    }

    if (action === "set_publish_status") {
      const targetId = SINGLETON_TABLES.has(table) ? 1 : Number(body.id);
      const nextStatus = body.publishStatus;
      if (!targetId || (nextStatus !== "draft" && nextStatus !== "published")) {
        return jsonResponse(req, 400, { error: "INVALID_PUBLISH_REQUEST" });
      }
      const { data, error } = await supabase
        .from(table)
        .update({
          publish_status: nextStatus,
          is_active: nextStatus === "published",
        })
        .eq("id", targetId)
        .select("*")
        .single();

      if (error) {
        return jsonResponse(req, 400, { error: "STATUS_UPDATE_FAILED", message: error.message });
      }
      return jsonResponse(req, 200, { row: data });
    }

    if (action === "delete") {
      if (SINGLETON_TABLES.has(table)) {
        return jsonResponse(req, 400, {
          error: "SINGLETON_DELETE_FORBIDDEN",
          message: "Singleton configuration rows cannot be deleted.",
        });
      }
      const targetId = Number(body.id);
      if (!targetId || Number.isNaN(targetId)) {
        return jsonResponse(req, 400, { error: "MISSING_ID" });
      }
      const { error } = await supabase.from(table).delete().eq("id", targetId);
      if (error) {
        return jsonResponse(req, 400, { error: "DELETE_FAILED", message: error.message });
      }
      return jsonResponse(req, 200, { deletedId: targetId });
    }

    return jsonResponse(req, 400, { error: "INVALID_ACTION" });
  } catch (err) {
    console.error("admin-cms unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to process admin CMS request.",
    });
  }
});
