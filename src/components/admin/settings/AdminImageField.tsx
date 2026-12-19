"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";

export interface AdminImageFieldProps {
  label: string;
  name: string;
  removeName?: string;
  currentSrc?: string;
  helperText?: string;
  /** Also accept SVG (blueprints and other line drawings). */
  allowSvg?: boolean;
  projectCover?: boolean;
  /** Show the preview at this placement's shape, e.g. [9, 19.5], and check the chosen file against it. `projectCover` = [4, 5]. */
  cropRatio?: [number, number];
  /** Narrowest side (px) below which the status line warns the image may look soft. Default 1200. */
  minSharpPx?: number;
}

/**
 * A file input with a live thumbnail — the currently-saved image (if any),
 * swapped for an instant client-side preview of whatever's just been
 * chosen (via `URL.createObjectURL`, no upload needed to see it), plus an
 * optional "remove" checkbox. Used for every Founder Profile image field
 * so choosing/replacing/removing a photo feels like a real image manager,
 * not a bare `<input type="file">`.
 */
export function AdminImageField({ label, name, removeName, currentSrc, helperText, projectCover, cropRatio, minSharpPx = 1200, allowSvg = false }: AdminImageFieldProps) {
  const ratio = cropRatio ?? (projectCover ? ([4, 5] as [number, number]) : undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const shown = preview ?? currentSrc;
  const [size, setSize] = useState<{src: string; width: number; height: number}>();
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div
        className={ratio ? "relative w-full shrink-0 overflow-hidden rounded-xl bg-zinc-900" : "border-border bg-surface relative size-20 shrink-0 overflow-hidden rounded-md border"}
        style={ratio ? { aspectRatio: `${ratio[0]} / ${ratio[1]}`, maxWidth: ratio[0] >= ratio[1] ? "20rem" : `${(16 * ratio[0]) / ratio[1]}rem` } : undefined}
      >
        {shown ? (
          <Image key={shown} src={shown} alt={ratio ? "How this placement crops the image" : ""} fill
            sizes={ratio ? "320px" : "80px"} className="object-cover"
            unoptimized={Boolean(ratio && preview)}
            onLoad={ratio && preview ? (event) => {
              const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
              setSize({ src: shown, width, height });
            } : undefined} />
        ) : (
          <div className="text-fg-subtle flex h-full items-center justify-center">
            <ImageIcon aria-hidden className="size-6" />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <Input
          label={label}
          name={name}
          type="file"
          accept={allowSvg ? ".jpg,.jpeg,.png,.webp,.svg" : ".jpg,.jpeg,.png,.webp"}
          helperText={helperText}
          onChange={(e) => {
            const file = e.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : null);
          }}
        />
        {ratio && preview && size?.src === preview && (
          <p role="status" className="text-body-sm font-medium">
            {size.width} × {size.height} px · {Math.abs(size.width / size.height - ratio[0] / ratio[1]) < 0.01 * (ratio[0] / ratio[1])
              ? `Exact ${ratio[0]}:${ratio[1]} fit.`
              : "Centre crop shown. Check the roof, entrance and sides before saving."}
            {Math.min(size.width, size.height) < minSharpPx && " May look soft on large screens."}
          </p>
        )}
        {removeName && currentSrc && <Checkbox name={removeName} label="Remove this image" />}
      </div>
    </div>
  );
}
