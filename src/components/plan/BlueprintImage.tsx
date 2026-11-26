"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { blueprintPreviewSrc } from "@/lib/blueprintPreview";
import { MONOCHROME_PLAN_FILTER } from "@/lib/portalPlanLook";

export function BlueprintImage({ src, alt, detail = false, preferOriginal = false, vectorKey, vectorDelay = 0, mono = false, style, ...props }: Omit<ComponentProps<"img">, "src" | "srcSet" | "onError" | "alt"> & {
  src: string;
  alt: string;
  detail?: boolean;
  preferOriginal?: boolean;
  /** Restore the original vector for a settled zoom. A new key starts a new glide. */
  vectorKey?: string;
  vectorDelay?: number;
  /** White lines on black: the preview bitmap is already drawn that way on the server; the original vector gets the matching CSS filter. */
  mono?: boolean;
}) {
  const preview = blueprintPreviewSrc(src, detail, mono);
  const requestedVector = !preferOriginal && vectorKey && preview !== src ? `${src}:${vectorKey}` : undefined;
  const [decodedVector, setDecodedVector] = useState<string>();
  const useVector = requestedVector !== undefined && decodedVector === requestedVector;
  const primary = preferOriginal || useVector ? src : preview;
  const fallback = primary === src ? preview : src;

  useEffect(() => {
    if (!requestedVector) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      const image = new Image();
      image.src = src;
      // Keep the lightweight preview visible while the original downloads and parses.
      void image.decode().then(() => {
        if (!cancelled) setDecodedVector(requestedVector);
      }).catch(() => {});
    }, vectorDelay);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [requestedVector, src, vectorDelay]);

  return (
    // eslint-disable-next-line @next/next/no-img-element -- each source already has a bounded bitmap size.
    <img
      key={preview}
      {...props}
      src={primary}
      style={mono ? { ...style, filter: primary === preview && preview !== src ? "brightness(1.35)" : MONOCHROME_PLAN_FILTER } : style}
      alt={alt}
      draggable={false}
      decoding="async"
      onError={(event) => {
        if (primary !== fallback && event.currentTarget.getAttribute("src") === primary) {
          if (mono && fallback === src) event.currentTarget.style.filter = MONOCHROME_PLAN_FILTER;
          event.currentTarget.src = fallback;
        }
      }}
    />
  );
}
