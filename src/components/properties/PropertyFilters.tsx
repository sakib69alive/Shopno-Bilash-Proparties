"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { UNIT_STATUS_LABEL, type UnitStatus } from "@/content/units";
import {
  getPropertyBedroomCounts,
  getPropertyLocations,
  getPropertyTypes,
  getProjectsWithListings,
  type PropertyListing,
} from "@/lib/properties";
import { PremiumSelect } from "@/components/ui/PremiumSelect";
import styles from "./Collection.module.css";

export interface PropertyFiltersProps {
  listings: PropertyListing[];
  resultCount: number;
  /** The URL's query params (read once by <PropertyResults>). */
  searchParams: Pick<URLSearchParams, "get" | "toString">;
}

type FilterKey = "q" | "project" | "type" | "status" | "city" | "beds" | "sort";

export function PropertyFilters({ listings, resultCount, searchParams }: PropertyFiltersProps) {
  const [expanded, setExpanded] = useState(false);

  const q = searchParams.get("q") ?? "";
  const project = searchParams.get("project") ?? "";
  const type = searchParams.get("type") ?? "";
  const status = searchParams.get("status") ?? "";
  const city = searchParams.get("city") ?? "";
  const beds = searchParams.get("beds") ?? "";
  const sort = searchParams.get("sort") ?? "";
  const activeCount = [project, type, status, city, beds, sort].filter(Boolean).length;

  const options = useMemo(() => {
    const projectOptions = getProjectsWithListings(listings)
      .map((p) => ({ value: p.slug, label: p.name }))
      .sort((a, b) => a.label.localeCompare(b.label));
    const typeOptions = getPropertyTypes(listings).map((v) => ({ value: v, label: v }));
    const statusOptions = (Object.keys(UNIT_STATUS_LABEL) as UnitStatus[]).map((v) => ({
      value: v,
      label: UNIT_STATUS_LABEL[v],
    }));
    const cityOptions = getPropertyLocations(listings).map((v) => ({ value: v, label: v }));
    const bedOptions = getPropertyBedroomCounts(listings).map((v) => ({
      value: String(v),
      label: `${v} Bedroom${v === 1 ? "" : "s"}`,
    }));
    return { projectOptions, typeOptions, statusOptions, cityOptions, bedOptions };
  }, [listings]);

  function updateParam(key: FilterKey, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    window.history.replaceState(null, "", params.size ? "?" + params : window.location.pathname);
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <label>
          <Search size={18} aria-hidden />
          <input type="search" aria-label="Search properties by name, project or location" placeholder="Search" value={q} onChange={(e) => updateParam("q", e.target.value)} />
        </label>
        <button type="button" aria-expanded={expanded} aria-controls="property-options" onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={16} aria-hidden /> Filters {activeCount || ""}
        </button>
        <div className={styles.count}>
          <span role="status">{resultCount} {resultCount === 1 ? "property" : "properties"}</span>
          {(q || activeCount > 0) && <button type="button" onClick={() => window.history.replaceState(null, "", window.location.pathname)}>Clear all</button>}
        </div>
      </div>
      <div id="property-options" hidden={!expanded} className={styles.options}>
        <PremiumSelect tone="dark" label="Development" anyLabel="All projects" options={options.projectOptions} value={project} onValueChange={(v) => updateParam("project", v)} />
        <PremiumSelect tone="dark" label="Type" anyLabel="Any type" options={options.typeOptions} value={type} onValueChange={(v) => updateParam("type", v)} />
        <PremiumSelect tone="dark" label="Availability" anyLabel="All statuses" options={options.statusOptions} value={status} onValueChange={(v) => updateParam("status", v)} />
        <PremiumSelect tone="dark" label="City" anyLabel="All cities" options={options.cityOptions} value={city} onValueChange={(v) => updateParam("city", v)} />
        {options.bedOptions.length > 0 && <PremiumSelect tone="dark" label="Bedrooms" anyLabel="Any size" options={options.bedOptions} value={beds} onValueChange={(v) => updateParam("beds", v)} />}
        <PremiumSelect tone="dark" label="Sort by" anyLabel="Default" options={[{ value: "name", label: "Name A-Z" }, { value: "availability", label: "Available first" }]} value={sort} onValueChange={(v) => updateParam("sort", v)} />
      </div>
    </div>
  );
}
