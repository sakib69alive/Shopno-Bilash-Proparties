import Link from "next/link";
import { BedDouble, Building2, Ruler, Bath, DoorOpen } from "lucide-react";
import { Cover } from "@/components/premium/Cover";
import { MediaBadges } from "@/components/media/MediaBadges";
import { SaveButton } from "@/components/saved/SaveButton";
import { UNIT_STATUS_LABEL, UNIT_STATUS_TONE } from "@/content/units";
import { cn } from "@/lib/utils";
import type { PropertyListing } from "@/lib/properties";


/**
 * The one listing-card design for /properties — image, status, name, a
 * short spec row (only the fields this particular unit actually has), and
 * price when it exists. Deliberately not a bordered/shadowed "product card":
 * whitespace and a hairline top rule do the separating, matching
 * <ProjectCard>'s editorial language rather than a marketplace grid.
 */
export function PropertyCardPremium({ listing, index }: { listing: PropertyListing; index?: number }) {
  const href = `/projects/${listing.project.slug}/units/${listing.slug}`;
  const number = index !== undefined ? String(index + 1).padStart(2, "0") : undefined;

  const specs = [
    listing.bedrooms !== undefined ? { icon: BedDouble, label: `${listing.bedrooms} Bed` } : null,
    listing.bathrooms !== undefined ? { icon: Bath, label: `${listing.bathrooms} Bath` } : null,
    listing.balconies !== undefined && listing.balconies > 0 ? { icon: DoorOpen, label: `${listing.balconies} Balcon${listing.balconies === 1 ? "y" : "ies"}` } : null,
    listing.area ? { icon: Ruler, label: listing.area } : null,
    listing.floor !== undefined ? { icon: Building2, label: `Floor ${listing.floor}` } : null,
  ].filter((s): s is { icon: typeof BedDouble; label: string } => s !== null);


  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-[#fffdf8] transition-colors hover:border-border-strong focus-within:border-accent">
      <SaveButton id={listing.id} name={listing.name} className="absolute top-4 right-4 z-10" />
      <Link href={href} className="flex flex-1 flex-col">
        <div className="relative isolate aspect-[4/3.2] overflow-hidden bg-[#dcd8c9]">
          <div className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-[1.05]">
            <Cover seed={listing.slug} src={listing.coverImage.src} alt={listing.coverImage.alt} sizes="33vw" />
          </div>
          <span className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#101612] uppercase backdrop-blur">
            <span className={cn("size-1.5 rounded-full", UNIT_STATUS_TONE[listing.status])} aria-hidden />
            {UNIT_STATUS_LABEL[listing.status]}
          </span>
          <span className="absolute bottom-4 left-4 rounded-xl bg-[#f7f4ec]/90 px-3.5 py-2 text-[15px] font-semibold text-[#101612] backdrop-blur">
            {listing.price || "Price on request"}
          </span>
          <MediaBadges videoUrl={listing.videoUrl} tour360Url={listing.tour360Url} className="absolute right-4 bottom-4" />
        </div>

        <div className="flex flex-1 flex-col p-5">
          <h3 className="font-serif-display text-[1.75rem] leading-tight tracking-tight">{listing.name}</h3>
          <p className="mt-1 text-[13px] text-[#6a7068]">
            {number && <span className="tabular-nums">{number} · </span>}
            {listing.project.name} · {listing.project.city} ·{" "}
            {listing.unitType === "Whole building" ? "Whole building, sold as one" : listing.unitType}
          </p>
          {specs.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#4b524a]">
              {specs.map(({ icon: Icon, label }) => (
                <span key={label} className="inline-flex items-center gap-1.5">
                  <Icon aria-hidden className="size-4 text-[#8a9087]" />
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </Link>
    </div>
  );
}
