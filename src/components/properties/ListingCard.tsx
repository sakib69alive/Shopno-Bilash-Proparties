import Link from "next/link";
import { BedDouble, ArrowUpRight, Ruler, Bath, DoorOpen } from "lucide-react";
import { Cover } from "@/components/premium/Cover";
import { MediaBadges } from "@/components/media/MediaBadges";
import { SaveButton } from "@/components/saved/SaveButton";
import { UNIT_STATUS_LABEL } from "@/content/units";
import styles from "./Collection.module.css";
import type { PropertyListing } from "@/lib/properties";


export function ListingCard({ listing }: { listing: PropertyListing }) {
  const href = `/projects/${listing.project.slug}/units/${listing.slug}`;
  const illustrative = listing.coverImage.src.includes("images.unsplash.com/");
  const specs = [
    listing.bedrooms !== undefined ? { icon: BedDouble, label: `${listing.bedrooms} Bed` } : null,
    listing.bathrooms !== undefined ? { icon: Bath, label: `${listing.bathrooms} Bath` } : null,
    listing.balconies !== undefined && listing.balconies > 0 ? { icon: DoorOpen, label: `${listing.balconies} Balcon${listing.balconies === 1 ? "y" : "ies"}` } : null,
    listing.area ? { icon: Ruler, label: listing.area } : null,
  ].filter((s): s is { icon: typeof BedDouble; label: string } => s !== null);


  return (
    <article className={styles.card}>
      <SaveButton id={listing.id} name={listing.name} className="absolute top-3 right-3 z-10 size-11 bg-black/60 backdrop-blur-md" />
      <Link href={href}>
        <div className={styles.photo}>
          <div>
            <Cover seed={listing.slug} src={listing.coverImage.src} alt={illustrative ? "" : listing.coverImage.alt} sizes="(min-width:1280px) 32vw, (min-width:640px) 48vw, 100vw" />
          </div>
          <span className={styles.status} data-available={listing.status === "available"}>{UNIT_STATUS_LABEL[listing.status]}</span>
          {illustrative && <small>Illustrative image</small>}
          <MediaBadges videoUrl={listing.videoUrl} tour360Url={listing.tour360Url} className="absolute right-4 bottom-4" />
        </div>
        <p className={styles.location}>{listing.project.name} · {listing.project.city}</p>
        <div className={styles.title}>
          <h3>{listing.name}</h3>
          <ArrowUpRight size={22} strokeWidth={1.5} aria-hidden />
        </div>
        <p className="mt-1 text-sm text-[#c4c0b9]">{listing.unitType}{listing.floor != null && <> · Floor {listing.floor}</>}</p>
        <div className={styles.specs}>
          {specs.map(({ icon: Icon, label }) => (
            <span key={label}><Icon size={16} strokeWidth={1.5} aria-hidden />{label}</span>
          ))}
        </div>
        <p className="mt-4 text-lg font-medium">{listing.price || "Price on request"}</p>
      </Link>
    </article>
  );
}
