import Link from "next/link";
import { ArrowUpRight, House, MapPinned } from "lucide-react";
import { PROJECT_STATUS_LABEL, type Project } from "@/content/projects";
import { Media } from "@/components/ui/Media";
import { HomeHeroDesktop } from "./HomeHeroDesktop";
import styles from "./Courtyard.module.css";

export function HomeLanding({ featuredProjects }: { featuredProjects: Project[] }) {
  return (
    <div className={styles.page}>
      <HomeHeroDesktop />
      <section className={styles.approach} aria-labelledby="approach-title">
        <p className={styles.label}>Our approach</p>
        <div className={styles.statement}>
          <h2 id="approach-title">What makes a place feel like <em>home?</em></h2>
          <p>It starts with daylight, a quiet corner and room to gather.</p>
        </div>
        <nav className={styles.guide} aria-label="Plan your next step">
          <Link href="/properties"><strong>Choose your layout</strong><span>Compare homes by size and bedrooms.</span><ArrowUpRight aria-hidden /></Link>
          <Link href="/projects"><strong>Explore neighbourhoods</strong><span>See where our developments are located.</span><ArrowUpRight aria-hidden /></Link>
          <Link href="/contact?type=property"><strong>Arrange a visit</strong><span>Tell our team which home you’d like to see.</span><ArrowUpRight aria-hidden /></Link>
        </nav>
      </section>
      {featuredProjects.length > 0 && (
        <section className={styles.projects} aria-labelledby="selected-title">
          <header><h2 id="selected-title"><em>Selected projects</em></h2><Link href="/projects">View all projects ↗</Link></header>
          <div className={styles.gallery} tabIndex={0} aria-label="Selected projects gallery" role="region">
            {featuredProjects.map((project) => (
              <Link href={`/projects/${project.slug}`} key={project.id} className={styles.card}>
                {project.coverImage?.src && <Media src={project.coverImage.src} alt={project.coverImage.alt} ratio="auto" sizes="72vw" containerClassName="absolute inset-0 h-full w-full" />}
                <div className={styles.caption}>
                  <span>{PROJECT_STATUS_LABEL[project.status]}</span>
                  <h3>{project.name}</h3>
                  <p>{project.location} <ArrowUpRight size={20} aria-hidden /></p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className={styles.contact} aria-labelledby="contact-title">
        <div className={styles.contactIntro}>
          <h2 id="contact-title">Let&rsquo;s talk about<br /><em>what&rsquo;s next.</em></h2>
        </div>
        <div className={styles.contactActions}>
          <Link href="/contact?type=property">
            <span className={styles.contactIcon}><House size={22} strokeWidth={1.5} aria-hidden /></span>
            <span>
              <strong>Find a place to call home</strong>
              <small>Explore available homes and arrange a private viewing.</small>
            </span>
            <span className={styles.contactArrow}><ArrowUpRight size={20} aria-hidden /></span>
          </Link>
          <Link href="/contact?type=land-jv">
            <span className={styles.contactIcon}><MapPinned size={22} strokeWidth={1.5} aria-hidden /></span>
            <span>
              <strong>See what your land could become</strong>
              <small>Discuss development options and a joint venture.</small>
            </span>
            <span className={styles.contactArrow}><ArrowUpRight size={20} aria-hidden /></span>
          </Link>
        </div>
      </section>
    </div>
  );
}
