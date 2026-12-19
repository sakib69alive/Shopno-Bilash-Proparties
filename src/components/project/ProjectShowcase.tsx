"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Maximize2, MapPin } from "lucide-react";
import { Lightbox } from "@/components/ui/Lightbox";
import { Media } from "@/components/ui/Media";
import { BlueprintImage } from "@/components/plan/BlueprintImage";
import { PROJECT_STATUS_LABEL, type Project } from "@/content/projects";
import type { Unit } from "@/content/units";
import styles from "./ProjectShowcase.module.css";

export function ProjectShowcase({ project, units }: { project: Project; units: Unit[] }) {
  const photos = [project.views?.desktop ?? project.coverImage, ...project.gallery].filter((photo, index, all) =>
    photo?.src && all.findIndex((item) => item?.src === photo.src) === index);
  const [index, setIndex] = useState(0);
  const [portraitSrc, setPortraitSrc] = useState("");
  const photo = photos[index];
  const [expanded, setExpanded] = useState<number | null>(null);
  const companion = photos.length > 1 && portraitSrc === photo?.src ? photos[(index + 1) % photos.length] : undefined;
  const plans = project.blueprintsHidden ? [] : project.blueprints?.filter((p) => !p.hidden && p.image?.src) ?? [];
  const preview = plans.find((p) => p.kind === "floor") ?? plans[0];
  const enquiry = new URLSearchParams({ type: "project", project: project.name });
  const facts = [
    ["Building type", project.buildingType || project.projectType],
    ["Floors", project.floors],
    ["Area", project.area],
    ["Completion year", project.completionYear],
  ];
  return (
    <section data-listing-detail className={styles.stage} aria-label="Explore this project">
      <div className={styles.hero}>
        <div className={styles.copy}>
          <Link href="/projects" className={styles.back}><ArrowLeft size={15} /> All projects</Link>
          <p className={styles.location}><MapPin size={15} /> {project.location}</p>
          <h1>{project.name}</h1>
          <p className={styles.description}>{project.shortDescription}</p>
          <div className={styles.actions}>
            <Link href={`/contact?${enquiry}`}>Arrange a visit <ArrowUpRight size={16} /></Link>
            {units.some((unit) => unit.status === "available") && <Link href={`/properties?${new URLSearchParams({ project: project.slug, status: "available" })}`}>Available properties <ArrowUpRight size={16} /></Link>}
          </div>
        </div>
        {photo && <div className={styles.gallery} data-pair={!!companion}>
          <Media key={photo.src} src={photo.src} alt={photo.alt} ratio="auto" sizes="55vw"
            containerClassName={styles.photo} onLoad={({ currentTarget }) => {
              setPortraitSrc(currentTarget.naturalHeight > currentTarget.naturalWidth ? photo.src : "");
            }} />
          {companion && <Media src={companion.src} alt={companion.alt} ratio="auto" sizes="17vw" containerClassName={styles.secondary} />}
          <button className={styles.expand} aria-label="View full photograph" onClick={() => setExpanded(index)}><Maximize2 size={17} /></button>
        {photos.length > 1 && <div className={styles.arrows}>
          <button aria-label="Previous photograph" onClick={() => setIndex((i) => (i + photos.length - 1) % photos.length)}><ArrowLeft size={18} /></button>
          <span aria-live="polite">{index + 1} / {photos.length}</span>
          <button aria-label="Next photograph" onClick={() => setIndex((i) => (i + 1) % photos.length)}><ArrowRight size={18} /></button>
        </div>}
        </div>}
      </div>
      <div className={styles.ribbon}>
        {preview && <a className={styles.plan} href="#building-plans">
          <BlueprintImage src={preview.image.src} preferOriginal alt="" loading="lazy" />
          <span>Explore floor plans <ArrowRight size={17} /></span>
        </a>}
        <dl className={styles.facts}>
          <div><dt>Status</dt><dd>{PROJECT_STATUS_LABEL[project.status]}</dd></div>
          {facts.map(([label, value]) => value != null && value !== "" && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </div>
      {expanded !== null && <Lightbox label="Project photographs" images={photos} index={expanded} onClose={() => setExpanded(null)} onNavigate={setExpanded} />}
    </section>
  );
}
