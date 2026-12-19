import type { PropertyListing } from "@/lib/properties";
import { PropertyCardClassic } from "./PropertyCardClassic";
import { PropertyCardPremium } from "./PropertyCardPremium";

/** Phone keeps the original card; desktop (lg+) gets the premium one. */
export function PropertyCard({ listing, index }: { listing: PropertyListing; index?: number }) {
  return (
    <>
      <div className="lg:hidden"><PropertyCardClassic listing={listing} index={index} /></div>
      <div className="hidden lg:block"><PropertyCardPremium listing={listing} index={index} /></div>
    </>
  );
}
