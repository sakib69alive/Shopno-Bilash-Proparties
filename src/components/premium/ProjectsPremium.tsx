"use client";

import { useMemo, type CSSProperties, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { PROJECT_STATUS_LABEL, type Project } from "@/content/projects";
import { compareByOrder } from "@/lib/sortOrder";
import { cn } from "@/lib/utils";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { scrollToCollection } from "@/components/navigation/SmoothScroll";
import { Cover } from "./Cover";
import { Media } from "@/components/ui/Media";
import { PremiumSelect } from "@/components/ui/PremiumSelect";
import styles from "./Premium.module.css";

export interface ProjectsPremiumStats {
  developmentCount: number;
  cityCount: number;
  activeCount: number;
}

function matches(project: Project, q: string) {
  if (!q) return true;
  return `${project.name} ${project.location} ${project.city} ${project.projectType}`.toLowerCase().includes(q.toLowerCase());
}

/**
 * Desktop Projects page: a clean photo banner, then a "Project collection"
 * with dropdown filters and a three-column grid.
 *
 * Banner photo: drop a file at `public/projects/studio.webp` (it is layered
 * over the brand courtyard image, which shows until that file exists).
 */
export function ProjectsPremium({ projects }: { projects: Project[]; stats?: ProjectsPremiumStats }) {
  usePageHeaderVariant("overlay");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get("q") ?? "";
  const type = searchParams.get("type") ?? "";
  const status = searchParams.get("status") ?? "";
  const city = searchParams.get("city") ?? "";

  const sortedAll = useMemo(
    () => [...projects].sort((a, b) => compareByOrder(a, b) || Number(b.featured) - Number(a.featured)),
    [projects],
  );
  const filtered = useMemo(
    () => sortedAll.filter((p) => matches(p, q) && (!type || p.projectType === type) && (!status || p.status === status) && (!city || p.city === city)),
    [sortedAll, q, type, status, city],
  );

  const uniq = (values: (string | undefined)[]) => Array.from(new Set(values.filter((v): v is string => !!v))).sort();
  const types = uniq(projects.map((p) => p.projectType));
  const cities = uniq(projects.map((p) => p.city));
  const statuses = uniq(projects.map((p) => p.status)) as Project["status"][];

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
  }
  const clearAll = () => router.replace(pathname, { scroll: false });

  function browseCollection(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const target = document.getElementById("developments");
    if (target && scrollToCollection(target, () => target.focus({ preventScroll: true }))) {
      event.preventDefault();
      if (location.hash !== "#developments") history.pushState(null, "", "#developments");
    }
  }

  return (
    <div className={cn(styles.page, styles.portfolio)} data-header-tone="dark">
      <section
        className={cn(styles.banner, styles.projectsHero)}
        data-header-tone="dark"
        aria-labelledby="projects-title"
        style={{ "--photo": "url('/projects/studio.webp')", "--pos": "75% 50%" } as CSSProperties}
      >
        <div>
          <h1 id="projects-title">Our projects</h1>
          <p className={styles.bannerSub}>Explore our work across Bangladesh.</p>
          <a href="#developments" onClick={browseCollection} className={cn(styles.btn, styles.bannerBtn)}>Browse projects <ArrowDown size={18} aria-hidden /></a>
        </div>
      </section>

      <section id="developments" tabIndex={-1} className={styles.collection} aria-labelledby="collection-title">
        <div className={styles.collectionHead}>
          <h2 id="collection-title">Project collection</h2>
          <div className={styles.selects}>
            <PremiumSelect tone="dark"
              className={styles.select}
              label="Location"
              anyLabel="All locations"
              value={city}
              options={cities.map((city) => ({ value: city, label: city }))}
              onValueChange={(value) => setParam("city", value)}
            />
            <PremiumSelect tone="dark"
              className={styles.select}
              label="Status"
              anyLabel="All statuses"
              value={status}
              options={statuses.map((status) => ({ value: status, label: PROJECT_STATUS_LABEL[status] }))}
              onValueChange={(value) => setParam("status", value)}
            />
            {types.length > 1 && (
              <PremiumSelect tone="dark"
                className={styles.select}
                label="Type"
                anyLabel="All types"
                value={type}
                options={types.map((type) => ({ value: type, label: type }))}
                onValueChange={(value) => setParam("type", value)}
              />
            )}
            {(city || status || type || q) && <button type="button" className={styles.clear} onClick={clearAll}>Clear all</button>}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.serif}>No developments match these filters.</p>
            <button type="button" className={cn(styles.btn, styles.btnGold)} style={{ marginTop: "1.5rem" }} onClick={clearAll}>Clear filters</button>
          </div>
        ) : (
          <div className={styles.projectGrid}>
            {filtered.map((project) => (
              <Link key={project.id} href={`/projects/${project.slug}`} className={styles.card}>
                <div className={styles.photoFrame}>
                  {project.coverImage?.src ? (
                    <Media src={project.coverImage.src} alt={project.coverImage.alt} ratio="auto" sizes="min(30vw, 600px)" containerClassName="absolute inset-0 h-full w-full" />
                  ) : <Cover seed={project.slug} />}
                  {project.projectType && <span className={styles.vType} aria-hidden>{project.projectType}</span>}
                </div>
                <div className={styles.cap2}>
                  <div>
                    <h3>{project.name}</h3>
                    <p>{project.location} <span aria-hidden>·</span> {PROJECT_STATUS_LABEL[project.status]}</p>
                  </div>
                  <span className={styles.arrow} aria-hidden><ArrowUpRight size={16} strokeWidth={1.5} /></span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className={styles.cta} aria-labelledby="projects-cta">
        <div className={styles.ctaIntro}>
          <h2 id="projects-cta">Arrange a<br /><em>site visit.</em></h2>
        </div>
        <div className={styles.ctaSide}>
          <p>Share your requirements and our sales team will arrange a visit or send you current availability and pricing.</p>
          <div className={styles.ctaActions}>
            <Link href="/contact?type=project" className={cn(styles.btn, styles.btnGold)}>Arrange a visit <ArrowUpRight size={18} aria-hidden /></Link>
            <Link href="/properties" className={cn(styles.btn, styles.btnGhost)}>Browse homes</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
