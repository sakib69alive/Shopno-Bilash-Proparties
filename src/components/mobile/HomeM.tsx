import Link from "next/link";
import { ArrowUpRight, MapPin, Moon } from "lucide-react";
import { Media } from "@/components/ui/Media";
import { PROJECT_STATUS_LABEL, type Project } from "@/content/projects";
import { ProjectRail } from "./ProjectRail";
import styles from "./HomeM.module.css";

export function HomeM({ featuredProjects, totals, slider }: {
  featuredProjects: Project[];
  totals: { label: string; value: number }[];
  slider?: { autoplay: boolean; seconds: number };
}) {
  const hasSlides = featuredProjects.length > 0;
  if (!hasSlides && totals.length < 2) return null;
  return (
    <section id="featured-projects" className={styles.projects} aria-labelledby="selected-title">
      <div className={styles.projectHeading}>
        <h2 id="selected-title">{hasSlides ? "Selected" : "Our"} <em>projects</em></h2>
        {totals.length > 1 && (
          <dl className={styles.figures} aria-label="Published project portfolio">
            {totals.map(({ label, value }) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        )}
      </div>
      {hasSlides && <ProjectRail autoplay={slider?.autoplay ?? true} seconds={slider?.seconds ?? 5}>
        {featuredProjects.map((project) => (
          <Link key={project.id} href={`/projects/${project.slug}`} className={styles.slide}>
            {project.coverImage.src && (
              <div className={styles.frame}>
                <Media ratio="auto" containerClassName={styles.cover}
                  src={project.coverImage.src} alt={project.coverImage.alt} sizes="(min-width: 1024px) 52vw, 90vw" />
                {/* Desktop: the evening render cross-fades in while the mouse is over the card (Admin → Website → Projects → Night photo). */}
                {project.nightImage?.src && (
                  <Media ratio="auto" containerClassName={`${styles.cover} ${styles.night}`}
                    src={project.nightImage.src} alt="" loading="lazy" sizes="(min-width: 1024px) 52vw, 1px" />
                )}
                <span className={styles.status}>{PROJECT_STATUS_LABEL[project.status]}</span>
                {(project.projectType || project.buildingType) && (
                  <span aria-hidden className={styles.kind}>{project.projectType || project.buildingType}</span>
                )}
                {project.nightImage?.src && (
                  <span aria-hidden className={styles.nightHint}><Moon strokeWidth={1.6} /> Evening view</span>
                )}
              </div>
            )}
            <div className={styles.details}>
              <h3>{project.name} <ArrowUpRight aria-hidden /></h3>
              {project.location && <p className={styles.place}><MapPin aria-hidden strokeWidth={1.5} /> {project.location}</p>}
            </div>
          </Link>
        ))}
      </ProjectRail>}
    </section>
  );
}
