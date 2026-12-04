import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const MAX_BYTES = 8 * 1024 * 1024;

const UploadInput = z.object({
  dataUrl: z.string().startsWith("data:image/").max(12_000_000),
});

export const uploadCasePhotoFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => UploadInput.parse(d))
  .handler(async ({ data }): Promise<{ path: string } | { error: string }> => {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { error: "Photo storage is not configured on this server." };
    }
    const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(data.dataUrl);
    if (!match) return { error: "Invalid image data" };
    const mime = match[1].toLowerCase();
    if (!ALLOWED_MIME.has(mime)) return { error: "Unsupported image type" };
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.byteLength > MAX_BYTES) return { error: "Image too large (max 8MB)" };
    const ext = mime.split("/")[1].replace("jpeg", "jpg");
    const path = `${crypto.randomUUID()}.${ext}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.storage
      .from("case-photos")
      .upload(path, bytes, { contentType: mime, upsert: false });
    if (error) return { error: error.message };
    return { path };
  });

const SignInput = z.object({ path: z.string().min(1).max(300) });

export const getSignedPhotoUrlFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => SignInput.parse(d))
  .handler(async ({ data }): Promise<{ url: string | null }> => {
    if (data.path.includes("..") || data.path.startsWith("/")) {
      return { url: null };
    }
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return { url: null };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed } = await supabaseAdmin.storage
      .from("case-photos")
      .createSignedUrl(data.path, 3600);
    return { url: signed?.signedUrl ?? null };
  });
