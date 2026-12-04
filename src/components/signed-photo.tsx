import { useEffect, useState } from "react";
import { getSignedPhotoUrl } from "@/lib/photos";
import { ImageOff } from "lucide-react";

export function SignedPhoto({
  path,
  alt,
  className = "w-full h-56 object-cover rounded-xl border border-border",
  fallbackClassName,
}: {
  path: string | null | undefined;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "empty">(path ? "loading" : "empty");

  useEffect(() => {
    if (!path) {
      setStatus("empty");
      setUrl(null);
      return;
    }
    let cancelled = false;
    setStatus("loading");
    getSignedPhotoUrl(path).then((resolved) => {
      if (cancelled) return;
      if (resolved) {
        setUrl(resolved);
        setStatus("ready");
      } else {
        setStatus("empty");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (!path) return null;

  if (status === "loading") {
    return (
      <div className={`skeleton ${fallbackClassName ?? className}`} aria-label="Loading photo" />
    );
  }

  if (status === "empty" || !url) {
    return (
      <div
        className={`flex items-center justify-center bg-muted/40 text-muted-foreground text-xs gap-1.5 ${fallbackClassName ?? className}`}
      >
        <ImageOff className="w-4 h-4" />
        <span>Photo unavailable</span>
      </div>
    );
  }

  return <img src={url} alt={alt} className={className} loading="lazy" />;
}
