import type { Metadata } from "next";
import { Suspense } from "react";
import { PropertiesEmptyState } from "@/components/properties/PropertiesEmptyState";
import { PropertiesHero, PropertiesViewing } from "@/components/properties/PropertiesHero";
import { PropertyResults, PropertyResultsStatic } from "@/components/properties/PropertyResults";
import { getPropertyListingsAsync } from "@/lib/propertiesAsync";

export const metadata: Metadata = {
  title: "Properties",
  description:
    "Every individually available property across our developments — apartments, commercial units and serviced plots, browsable on their own terms.",
  alternates: { canonical: "/properties" },
};

/** Reads the Website CMS's Properties data via `getPropertyListingsAsync`. */
export default async function PropertiesPage() {
  const listings = await getPropertyListingsAsync();
  const availableCount = listings.filter((l) => l.status === "available").length;
  return (
    <div data-header-tone="dark" className="bg-[#0e0e0d] text-[#f6f0e5] [--color-surface:#191917] [--color-fg-subtle:#bbb7ae] [--color-fg:#f6f0e5] [--color-fg-muted:#c7c3bb] [--color-accent:#f6f0e5] [--color-border-strong:#55534e] [color-scheme:dark]">
      <PropertiesHero availableCount={availableCount} />

      {listings.length === 0 ? (
        <div id="property-collection" tabIndex={-1} className="scroll-mt-[calc(var(--m-topbar-h)+env(safe-area-inset-top))] lg:scroll-mt-16"><PropertiesEmptyState /></div>
      ) : (
        <>
          <Suspense fallback={<PropertyResultsStatic listings={listings} />}>
            <PropertyResults listings={listings} />
          </Suspense>

          <PropertiesViewing />
        </>
      )}
    </div>
  );
}
