import { supabase } from "@/integrations/supabase/client";

export async function uploadCasePhoto(file: File): Promise<string | null> {
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("case-photos").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    console.error("upload error", error);
    return null;
  }
  return path;
}

export async function getSignedPhotoUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("case-photos").createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
