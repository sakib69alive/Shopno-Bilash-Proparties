"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { Media } from "@/components/ui/Media";
import { MediaBadges } from "@/components/media/MediaBadges";
import { PROJECT_STATUS_LABEL, type Project, type ProjectStatus } from "@/content/projects";
import type { Unit } from "@/content/units";
import { getProjectAvailability } from "@/lib/projectAvailability";
import s from "./Portfolio.module.css";
import { EmptyCard } from "./EmptyCard";

const STATUS_ORDER: ProjectStatus[] = ["ongoing", "near-completion", "upcoming", "planning", "completed", "handed-over", "sold-out"];

function ShowcaseCard({ project, units, priority }: { project: Project; units: Unit[]; priority: boolean }) {
  const { available } = getProjectAvailability(project, units);
  const facts = [
    available ? `${available} available` : null,
    project.floors ? `${project.floors} floors` : null,
    project.completionYear ? `Completion ${project.completionYear}` : null,
  ].filter((f): f is string => f !== null);

  return (
    <Link href={`/projects/${project.slug}`} className={s.card}>
      <div className={s.photo}>
        <Media
          ratio="auto"
          src={project.coverImage?.src}
          alt={project.coverImage?.alt ?? project.name}
          sizes="(min-width: 700px) 46vw, 92vw"
          priority={priority}
          containerClassName="absolute inset-0 h-full w-full rounded-none"
        />
        <span className={s.status}>{PROJECT_STATUS_LABEL[project.status]}</span>
        {project.projectType && <span className={s.vType} aria-hidden>{project.projectType}</span>}
        <MediaBadges videoUrl={project.videoUrl} tour360Url={project.tour360Url} className="absolute bottom-3 left-3 z-[2]" />
      </div>
      <div className={s.caption}>
        <div>
          <h2>{project.name}</h2>
          <p>{project.location}</p>
        </div>
        <span className={s.arrow} aria-hidden><ArrowUpRight /></span>
      </div>
      {facts.length > 0 && <p className={s.facts}>{facts.join(" · ")}</p>}
    </Link>
  );
}

export function ProjectsM({ projects, units }: { projects: Project[]; units: Unit[] }) {
  const [status, setStatus] = useState("");
  const [city, setCity] = useState("");
  const statuses = STATUS_ORDER.filter(value => projects.some(p => p.status === value));
  const cities = Array.from(new Set(projects.map(p => p.city).filter(Boolean))).sort();
  const visible = projects.filter(p => (!status || p.status === status) && (!city || p.city === city));
  const filtered = Boolean(status || city);

  return (
    <section className={`${s.page} lg:hidden`} aria-label="Project collection">
      <h1>Our <em>projects.</em></h1>
      {projects.length === 0 ? (
        <EmptyCard title="No projects listed yet" description="Get in touch to hear about our developments."
          action={{ label: "Talk to us", href: "/contact?type=project" }} />
      ) : (
        <>
          {(statuses.length > 1 || cities.length > 1) && (
            <div className={s.filters}>
              {statuses.length > 1 && (
                <label>
                  <select aria-label="Project status" value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="">All statuses</option>
                    {statuses.map(value => <option key={value} value={value}>{PROJECT_STATUS_LABEL[value]}</option>)}
                  </select>
                  <ChevronDown aria-hidden />
                </label>
              )}
              {cities.length > 1 && (
                <label>
                  <select aria-label="City" value={city} onChange={e => setCity(e.target.value)}>
                    <option value="">All cities</option>
                    {cities.map(value => <option key={value} value={value}>{value}</option>)}
                  </select>
                  <ChevronDown aria-hidden />
                </label>
              )}
            </div>
          )}
          {filtered && (
            <div className={s.results}>
              <span role="status">{visible.length} {visible.length === 1 ? "project" : "projects"}</span>
              <button type="button" onClick={() => { setStatus(""); setCity(""); }}>Clear filters</button>
            </div>
          )}
          {visible.length === 0 ? (
            <EmptyCard title="No matching projects" description="Try a different status or city." />
          ) : (
            <div className={s.grid}>
              {visible.map((project, index) => (
                <ShowcaseCard key={project.id} project={project} units={units} priority={index === 0} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
