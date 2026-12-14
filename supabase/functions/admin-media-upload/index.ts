import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  buildCorsHeaders,
  createServiceClient,
  jsonResponse,
  requireAdminUser,
} from "../_shared/common.ts";

const BUCKET_RULES: Record<
  string,
  { isPublic: boolean; maxBytes: number; mimes: string[]; category: string }
> = {
  "brand-assets": {
    isPublic: true,
    maxBytes: 2 * 1024 * 1024,
    mimes: ["image/png", "image/webp", "image/svg+xml", "image/x-icon"],
    category: "brand",
  },
  "product-assets": {
    isPublic: true,
    maxBytes: 5 * 1024 * 1024,
    mimes: ["image/png", "image/webp", "image/jpeg", "image/svg+xml"],
    category: "product",
  },
  "founder-assets": {
    isPublic: true,
    maxBytes: 5 * 1024 * 1024,
    mimes: ["image/png", "image/webp", "image/jpeg"],
    category: "founder",
  },
  "course-assets": {
    isPublic: true,
    maxBytes: 5 * 1024 * 1024,
    mimes: ["image/png", "image/webp", "image/jpeg", "image/svg+xml"],
    category: "course",
  },
  "interface-assets": {
    isPublic: true,
    maxBytes: 5 * 1024 * 1024,
    mimes: ["image/png", "image/webp", "image/jpeg", "image/svg+xml"],
    category: "interface",
  },
  documents: {
    isPublic: false,
    maxBytes: 25 * 1024 * 1024,
    mimes: ["application/pdf"],
    category: "document",
  },
};

function validateMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (mime === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mime === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/webp") {
    if (bytes.length < 12) return false;
    const header = new TextDecoder().decode(bytes.slice(0, 12));
    return header.startsWith("RIFF") && header.slice(8, 12) === "WEBP";
  }
  if (mime === "application/pdf") {
    return bytes.length >= 5 && new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  }
  if (mime === "image/svg+xml") {
    const text = new TextDecoder().decode(bytes);
    const trimmed = text.trim().toLowerCase();
    const looksLikeSvg = trimmed.startsWith("<svg") || (trimmed.startsWith("<?xml") && trimmed.includes("<svg"));
    const hasScript = /<script[\s>]|on[a-z]+\s*=|javascript:/i.test(text);
    return looksLikeSvg && !hasScript;
  }
  if (mime === "image/x-icon") {
    return bytes.length >= 4 && bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0;
  }
  return false;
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

    const contentType = req.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return jsonResponse(req, 400, {
        error: "INVALID_CONTENT_TYPE",
        message: "Expected multipart/form-data payload.",
      });
    }

    const form = await req.formData();
    const file = form.get("file");
    const bucket = String(form.get("bucket") ?? "").trim();
    const storagePath = String(form.get("storagePath") ?? "").trim().replace(/^\/+/, "");
    const slug = String(form.get("slug") ?? "").trim();
    const assetName = String(form.get("assetName") ?? "").trim();
    const altText = String(form.get("altText") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    const widthRaw = form.get("width");
    const heightRaw = form.get("height");

    const rule = BUCKET_RULES[bucket];
    if (!rule) {
      return jsonResponse(req, 400, {
        error: "INVALID_BUCKET",
        message: "Unsupported storage bucket.",
      });
    }

    if (!storagePath || storagePath.includes("..") || /\s/.test(storagePath)) {
      return jsonResponse(req, 400, {
        error: "INVALID_STORAGE_PATH",
        message: "Provide a clean storage object path without spaces or '..'.",
      });
    }

    if (!slug || !assetName) {
      return jsonResponse(req, 400, {
        error: "MISSING_METADATA",
        message: "slug and assetName are required.",
      });
    }

    if (!(file instanceof File)) {
      return jsonResponse(req, 400, {
        error: "MISSING_FILE",
        message: "File payload is missing.",
      });
    }

    const mimeType = file.type;
    if (!rule.mimes.includes(mimeType)) {
      return jsonResponse(req, 400, {
        error: "UNSUPPORTED_MIME",
        message: `File type ${mimeType} is not allowed in ${bucket}.`,
      });
    }

    if (file.size <= 0 || file.size > rule.maxBytes) {
      return jsonResponse(req, 400, {
        error: "FILE_TOO_LARGE",
        message: `File size must be between 1 byte and ${rule.maxBytes} bytes.`,
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validateMagicBytes(bytes, mimeType)) {
      return jsonResponse(req, 400, {
        error: "INVALID_FILE_SIGNATURE",
        message: "Uploaded file contents failed MIME/signature validation.",
      });
    }

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, bytes, {
        contentType: mimeType,
        upsert: true,
        cacheControl: rule.isPublic ? "31536000" : "60",
      });

    if (uploadError) {
      return jsonResponse(req, 500, {
        error: "UPLOAD_FAILED",
        message: uploadError.message,
      });
    }

    const publicUrl = rule.isPublic
      ? supabase.storage.from(bucket).getPublicUrl(storagePath).data.publicUrl
      : null;

    const fileType =
      bucket === "documents"
        ? "document"
        : mimeType === "image/svg+xml"
          ? "icon"
          : "image";

    const width = widthRaw ? Number(widthRaw) : null;
    const height = heightRaw ? Number(heightRaw) : null;

    const { data: asset, error: metaError } = await supabase
      .from("media_assets")
      .upsert(
        {
          slug,
          asset_name: assetName,
          storage_bucket: bucket,
          storage_path: storagePath,
          public_url: publicUrl,
          file_type: fileType,
          mime_type: mimeType,
          file_size: bytes.byteLength,
          width: width && width > 0 ? width : null,
          height: height && height > 0 ? height : null,
          alt_text: altText,
          description,
          category: rule.category,
          is_active: true,
        },
        { onConflict: "slug" }
      )
      .select("*")
      .single();

    if (metaError || !asset) {
      return jsonResponse(req, 500, {
        error: "METADATA_SAVE_FAILED",
        message: metaError?.message || "Failed to save asset metadata.",
      });
    }

    return jsonResponse(req, 200, { asset });
  } catch (err) {
    console.error("admin-media-upload unexpected error:", err);
    return jsonResponse(req, 500, {
      error: "INTERNAL_ERROR",
      message: "Unable to process media upload.",
    });
  }
});
