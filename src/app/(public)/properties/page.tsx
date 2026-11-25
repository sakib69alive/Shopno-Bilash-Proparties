import type { Metadata } from "next";
import { Suspense } from "react";
import { DesktopOnly } from "@/components/mobile/DesktopOnly";
import { PropertiesByDevelopment } from "@/components/properties/PropertiesByDevelopment";
import { PropertiesEmptyState } from "@/components/properties/PropertiesEmptyState";
import { PropertiesEnquiryCTA } from "@/components/properties/PropertiesEnquiryCTA";

import { PropertiesFeaturedClassic } from "@/components/properties/PropertiesFeaturedClassic";
import { PropertiesHero, PropertiesViewing } from "@/components/properties/PropertiesHero";
import { PropertiesHeroClassic } from "@/components/properties/PropertiesHeroClassic";
import { PropertyResults } from "@/components/properties/PropertyResults";
import { PropertyTypesBreakdown } from "@/components/properties/PropertyTypesBreakdown";
import { getPropertyTypes, getProjectsWithListings } from "@/lib/properties";
import { getPropertyListingsAsync } from "@/lib/propertiesAsync";

export const metadata: Metadata = {
  title: "Properties",
  description:
    "Every individually available property across our developments — apartments, commercial units and serviced plots, browsable on their own terms.",
  alternates: { canonical: "/properties" },
};

/** Reads the Website CMS's Properties data (`getPropertyListingsAsync`), not the static files directly — see `lib/properties.ts`. Phone keeps the original hero/featured; desktop (lg+) gets the premium ones. */
export default async function PropertiesPage() {
  const listings = await getPropertyListingsAsync();
  const availableCount = listings.filter((l) => l.status === "available").length;
  const heroStats = {
    availableCount,
    developmentCount: getProjectsWithListings(listings).length,
    typeCount: getPropertyTypes(listings).length,
  };

  return (
    <>
      <div className="lg:hidden"><PropertiesHeroClassic {...heroStats} /></div>
      <DesktopOnly><PropertiesHero {...heroStats} /></DesktopOnly>

      {listings.length === 0 ? (
        <div id="property-collection" tabIndex={-1}><PropertiesEmptyState /></div>
      ) : (
        <>
          <div className="lg:hidden"><PropertiesFeaturedClassic listings={listings} /></div>

          <Suspense fallback={null}>
            <PropertyResults listings={listings} />
          </Suspense>

          <DesktopOnly><PropertiesViewing /></DesktopOnly>
          <div className="lg:hidden">
            <PropertyTypesBreakdown listings={listings} />
            <PropertiesEnquiryCTA />
            <PropertiesByDevelopment listings={listings} />
          </div>
        </>
      )}
    </>
  );
}
