import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/content/projects";
import { HomeM } from "@/components/mobile/HomeM";
import { HomeHeroM } from "@/components/mobile/HomeHeroM";
import styles from "./Courtyard.module.css";

const enquiries = [
  ["Schedule a site visit", "/contact?type=property"],
  ["Joint venture enquiry", "/contact?type=land-jv"],
  ["General enquiry", "/contact"],
];

export function HomeLanding({ projects, featuredProjects, companyName, slider }: {
  projects: Project[];
  featuredProjects: Project[];
  companyName: string;
  slider?: { autoplay: boolean; seconds: number };
}) {
  const cities = new Set(projects.map(({ city }) => city.trim().toLowerCase()).filter(Boolean));
  const active = projects.filter(({ status }) => status === "ongoing" || status === "near-completion");
  const finished = projects.filter(({ status }) => status === "completed" || status === "handed-over");
  const totals = [
    { label: projects.length === 1 ? "Listed project" : "Listed projects", value: projects.length },
    { label: "In progress", value: active.length },
    { label: "Completed", value: finished.length },
    { label: cities.size === 1 ? "City" : "Cities", value: cities.size },
  ].filter(({ value }) => value > 0);

  return (
    <div className={styles.page}>
      <HomeHeroM companyName={companyName} />

      <section id="our-approach" className={styles.story}>
        <Image src="/brand/sb-icon-white.svg" width={22} height={37} alt="" />
        <h2>Practical design, <em>reliable delivery.</em></h2>
        <p>{companyName} develops residential buildings in Bangladesh. Every layout is planned for natural light, ventilation and efficient use of space, and one team manages each project from site assessment through construction and handover.</p>
        <Link href="/about">About the company <ArrowUpRight aria-hidden /></Link>
      </section>

      <HomeM featuredProjects={featuredProjects} totals={totals} slider={slider} />

      <div id="next-steps" className={styles.nextSteps}>
        <section className={styles.land} aria-labelledby="home-landowners-title">
          <p className={styles.label}>For landowners</p>
          <h2 id="home-landowners-title">Joint ventures <em>for landowners.</em></h2>
          <p>Find out what your plot can support and how our joint venture agreements are structured.</p>
          <Link className={styles.outline} href="/landowners">Joint venture details <ArrowUpRight aria-hidden /></Link>
        </section>
        <section className={styles.contact} aria-labelledby="home-contact-title">
          <p className={styles.label}>Enquiries</p>
          <h2 id="home-contact-title">Contact <em>our team.</em></h2>
          <ul>
            {enquiries.map(([label, href]) => (
              <li key={href}>
                <Link href={href}>{label} <ArrowUpRight aria-hidden /></Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
