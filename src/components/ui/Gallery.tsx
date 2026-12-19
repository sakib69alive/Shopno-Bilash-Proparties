"use client";

import { useCallback, useState } from "react";
import { Maximize2 } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Lightbox } from "@/components/ui/Lightbox";
import { Media } from "@/components/ui/Media";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { cn } from "@/lib/utils";
import type { ImageAsset } from "@/content/shared";

/** Every 5th image gets the large treatment, for an asymmetric rather than uniform grid. */
function isLarge(i: number) {
  return i % 5 === 0;
}

export interface GalleryProps {
  images: ImageAsset[];
  label?: string;
  background?: "bg" | "surface" | "transparent";
  projectLayout?: boolean;
}

/**
 * Asymmetric grid (not a uniform thumbnail wall) that opens into a
 * full-screen <Lightbox> — used for both the Project and Unit galleries.
 * Renders nothing if there are no images, rather than an empty section.
 */
export function Gallery({ images, label = "Gallery", background = "transparent", projectLayout = false }: GalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const close = useCallback(() => setLightboxIndex(null), []);

  if (images.length === 0) return null;
  const lastRowSize = images.length % 3;

  return (
    <Section spacing="lg" background={background} className={projectLayout ? "lg:py-10!" : undefined}>
      <Container className={projectLayout ? "lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!" : undefined}>
        <Reveal as={projectLayout ? "h2" : "p"} className={cn("text-label text-fg-subtle mb-10 uppercase", projectLayout && "lg:mb-6 lg:font-serif-display! lg:text-5xl! lg:font-normal! lg:tracking-tight! lg:text-accent lg:normal-case")}>
          {label}
        </Reveal>

        <div className={cn("grid auto-rows-[160px] grid-cols-2 gap-3 sm:auto-rows-[200px] sm:grid-cols-3 lg:auto-rows-[240px]", projectLayout && "lg:grid-cols-6 lg:auto-rows-[clamp(17rem,25vw,25rem)] lg:gap-4")}>
          {images.map((image, i) => {
            const fullWidth = lastRowSize === 1 && i === images.length - 1;
            const halfWidth = lastRowSize === 2 && i >= images.length - 2;
            const projectWidth = fullWidth ? "lg:col-span-6" : halfWidth ? "lg:col-span-3" : "lg:col-span-2";
            const desktopSize = projectLayout && fullWidth ? "100vw" : projectLayout && halfWidth ? "50vw" : "33vw";
            return (
              <Reveal
                key={image.src + i}
                delay={Math.min(i, 6) * 40}
                className={cn(
                  isLarge(i) && "col-span-2 row-span-2",
                  projectLayout && "lg:row-span-1",
                  projectLayout && projectWidth,
                )}
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(i)}
                  aria-label={`Open image ${i + 1} of ${images.length}: ${image.alt}`}
                  className={cn("group block h-full w-full", projectLayout && "lg:relative lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:focus-visible:outline-offset-4")}
                >
                  <Media
                    ratio="auto"
                    containerClassName="h-full"
                    src={image.src}
                    alt=""
                    sizes={`(min-width: 1024px) ${desktopSize}, 50vw`}
                    className="motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[var(--ease-standard)] motion-safe:group-hover:scale-105"
                  />
                  {projectLayout && <span aria-hidden className="absolute right-4 bottom-4 hidden size-10 place-items-center rounded-full bg-surface text-fg shadow-sm group-hover:bg-accent group-hover:text-accent-foreground lg:grid"><Maximize2 size={16} /></span>}
                </button>
              </Reveal>
            );
          })}
        </div>
      </Container>

      <Lightbox images={images} index={lightboxIndex} onClose={close} onNavigate={setLightboxIndex} label={label} />
    </Section>
  );
}
