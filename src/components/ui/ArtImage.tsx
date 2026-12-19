import { getImageProps } from "next/image";

type ArtSource = { media: string; src: string };

type ArtImageProps = {
  /** Fallback image, used when no `sources` media query matches. */
  src: string;
  /** Art-directed alternatives, first match wins (same order rules as `<picture>`). */
  sources?: ArtSource[];
  alt: string;
  sizes?: string;
  /** Above-the-fold hero: load at once, high priority. */
  eager?: boolean;
  className?: string;
  pictureClassName?: string;
};

/**
 * `<picture>` with a different photo per screen size, but every photo goes
 * through the Next.js image optimizer (resized to the phone's width, served
 * as AVIF/WebP), instead of the full original file. The `<img>` fills its
 * positioned parent, like `<Image fill>`.
 */
export function ArtImage({ src, sources = [], alt, sizes = "100vw", eager, className, pictureClassName }: ArtImageProps) {
  const common = { alt, fill: true, sizes } as const;
  const { props: img } = getImageProps({
    ...common,
    src,
    ...(eager ? { loading: "eager" as const, fetchPriority: "high" as const } : {}),
  });
  return (
    <picture className={pictureClassName}>
      {sources.map((source) => (
        <source key={source.media} media={source.media} sizes={sizes} srcSet={getImageProps({ ...common, src: source.src }).props.srcSet} />
      ))}
      <img {...img} alt={alt} className={className} />
    </picture>
  );
}
