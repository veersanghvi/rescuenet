import { uploadCasePhotoFn, getSignedPhotoUrlFn } from "./photos.functions";

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function uploadCasePhoto(file: File): Promise<string | null> {
  try {
    const dataUrl = await fileToDataUrl(file);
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
  try {
    const res = await getSignedPhotoUrlFn({ data: { path } });
    return res.url;
  } catch {
    return null;
  }
}
