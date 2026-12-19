"use client";

import { compareByOrder } from "@/lib/sortOrder";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { STATUS_PRIORITY, type PropertyListing } from "@/lib/properties";
import { cn } from "@/lib/utils";
import { ListingCard } from "./ListingCard";
import { PropertyFilters } from "./PropertyFilters";

const PHONE_BATCH = 6;

function matches(listing: PropertyListing, q: string) {
  if (!q) return true;
  const haystack =
    `${listing.name} ${listing.unitType} ${listing.project.name} ${listing.project.location} ${listing.project.city}`.toLowerCase();
  return haystack.includes(q.toLowerCase());
}

/**
 * Filters `listings` against the URL's params (also read independently by
 * <PropertyFilters> — both are simply connected to the same URL state, same
 * pattern as <ProjectResults>) and renders the matches in a restrained
 * three-column grid. Default order surfaces available units first without
 * requiring the visitor to filter for them.
 */
export function PropertyResults({ listings }: { listings: PropertyListing[] }) {
  return <PropertyResultsView listings={listings} searchParams={useSearchParams()} />;
}

const NO_PARAMS = new URLSearchParams();

/**
 * The unfiltered list, for <PropertyResults>' Suspense fallback: a static
 * page can't read the URL at build time, so without this the server HTML had
 * no listings at all and phones saw them pop in (layout shift, long task)
 * only after the JavaScript ran. With no query in the URL the live version
 * renders exactly the same markup, so hydration has nothing to change.
 */
export function PropertyResultsStatic({ listings }: { listings: PropertyListing[] }) {
  return <PropertyResultsView listings={listings} searchParams={NO_PARAMS} />;
}

function PropertyResultsView({
  listings,
  searchParams,
}: {
  listings: PropertyListing[];
  searchParams: Pick<URLSearchParams, "get" | "toString">;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const q = searchParams.get("q") ?? "";
  const project = searchParams.get("project") ?? "";
  const type = searchParams.get("type") ?? "";
  const status = searchParams.get("status") ?? "";
  const city = searchParams.get("city") ?? "";
  const beds = searchParams.get("beds") ?? "";

  const sort = searchParams.get("sort");
  const filtered = useMemo(
    () =>
      listings.filter(
        (l) =>
          matches(l, q) &&
          (!project || l.project.slug === project) &&
          (!type || l.unitType === type) &&
          (!status || l.status === status) &&
          (!city || l.project.city === city) &&
          (!beds || String(l.bedrooms ?? "") === beds),
      ),
    [listings, q, project, type, status, city, beds],
  );

  const sorted = useMemo(
    () =>
      [...filtered].sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name, undefined, { numeric: true });
        if (sort === "availability" && a.status !== b.status) return STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
        // The admin's own order wins (projects first, then that project's properties); unordered items fall through to the rules below.
        const byAdmin = compareByOrder(a.project, b.project) || compareByOrder(a, b);
        if (byAdmin !== 0) return byAdmin;
        const byStatus = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
        if (byStatus !== 0) return byStatus;
        const byFeatured = Number(b.project.featured) - Number(a.project.featured);
        if (byFeatured !== 0) return byFeatured;
        return a.name.localeCompare(b.name);
      }),
    [filtered, sort],
  );

  const resultsKey = sorted.map((l) => l.id).join(",");
  // Phones list a few at a time; a new filter starts again from the first batch.
  const [shown, setShown] = useState({ key: resultsKey, count: PHONE_BATCH });
  const limit = shown.key === resultsKey ? shown.count : PHONE_BATCH;


  return (
    <>
      <section id="property-collection" tabIndex={-1} className="scroll-mt-24 pt-6 pb-5 lg:py-9">
        <Container>
          <h2 className="sr-only">Explore properties</h2>
          <PropertyFilters listings={listings} resultCount={sorted.length} searchParams={searchParams} />
        </Container>
      </section>

      <div>
        {sorted.length === 0 ? (
          <Section spacing="lg">
            <Container size="narrow" className="text-center">
              <p className="text-h2 text-balance">No properties match these filters.</p>
              <p className="text-body text-fg-muted mt-4">
                Try a different search term, or clear your filters to see every available property.
              </p>
              <button
                type="button"
                onClick={() => router.replace(pathname, { scroll: false })}
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-8")}
              >
                Clear Filters
              </button>
            </Container>
          </Section>
        ) : (
          <section className="pb-14">
            <Container>
              <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {sorted.map((listing, i) => (
                  <div key={listing.id} className={i >= limit ? "max-lg:hidden" : undefined}>
                    <ListingCard listing={listing} />
                  </div>
                ))}
              </div>
              {sorted.length > limit && (
                <button
                  type="button"
                  onClick={() => setShown({ key: resultsKey, count: limit + PHONE_BATCH })}
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "mt-10 w-full rounded-full lg:hidden")}
                >
                  Show more ({sorted.length - limit})
                </button>
              )}
            </Container>
          </section>
        )}
      </div>
    </>
  );
}
