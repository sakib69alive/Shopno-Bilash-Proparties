import { Media } from "@/components/ui/Media";
import { ArtTile, type ArtPalette } from "./ArtTile";
import { SHOW_COVER_PHOTOS } from "./config";

/** Fills its (relatively positioned) parent with a photo or, by default, generated artwork. */
export function Cover({
  seed,
  src,
  alt = "",
  palette,
  sizes = "50vw",
}: {
  seed: string;
  src?: string;
  alt?: string;
  palette?: ArtPalette;
  sizes?: string;
}) {
  if (SHOW_COVER_PHOTOS && src) {
    return <Media src={src} alt={alt} ratio="auto" sizes={sizes} containerClassName="absolute inset-0 h-full w-full" />;
  }
  return <ArtTile seed={seed} palette={palette} className="absolute inset-0 h-full w-full" />;
}
