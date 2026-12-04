import { compressImage, fileToDataUrl } from "./photo-compress";
import { uploadCasePhotoFn, getSignedPhotoUrlFn } from "./photos.functions";

const signedUrlCache = new Map<string, { url: string | null; expiresAt: number }>();

export async function uploadCasePhoto(file: File): Promise<string | null> {
  try {
    const compressed = await compressImage(file, { maxDim: 1600, quality: 0.82 });
    const dataUrl = await fileToDataUrl(compressed);
    const res = await uploadCasePhotoFn({ data: { dataUrl } });
    if ("error" in res) {
      console.error("upload error", res.error);
      return null;
    }
    return res.path;
  } catch (e) {
    console.error("upload error", e);
    return null;
  }
}

export async function getSignedPhotoUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;

  const cached = signedUrlCache.get(path);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  try {
    const res = await getSignedPhotoUrlFn({ data: { path } });
    signedUrlCache.set(path, {
      url: res.url,
      expiresAt: Date.now() + 50 * 60 * 1000,
    });
    return res.url;
  } catch {
    return null;
  }
}
