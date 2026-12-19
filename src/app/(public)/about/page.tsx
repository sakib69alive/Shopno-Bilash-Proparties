import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { StoryHero } from "./StoryHero";
import s from "./story.module.css";
import { listMilestonesSorted } from "@/features/companyMilestones/repository";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import type { Statistic } from "@/content/home";

export const metadata: Metadata = {
  title: "About",
  description:
    "Company profile of Shopno Bilash Properties: how we plan, build and hand over residential projects for buyers, landowners and investors.",
};

export default async function AboutPage() {
  const [milestones, settings] = await Promise.all([
    listMilestonesSorted(),
    companySettingsRepository.findById(COMPANY_SETTINGS_ID),
  ]);

  const impactStats: Statistic[] = [
    { label: "Ongoing Developments", value: settings?.impactOngoingDevelopments ?? null },
    { label: "Development Area", value: settings?.impactDevelopmentAreaAcres ?? null, suffix: " acres" },
    { label: "Locations", value: settings?.impactLocations ?? null },
    { label: "Landowner Partnerships", value: settings?.impactLandownerPartnerships ?? null },
  ];

  const stats = impactStats.filter(({ value }) => value != null);

  return (
    <article className={s.page}>
      <StoryHero />
      <section id="approach" className={s.intro} data-header-tone="dark">
        <Image src="/brand/sb-icon-white.svg" alt="" width={26} height={44} />
        <h2>How we plan{" "}<br /><em>each building.</em></h2>
        <p>Every project begins with a study of the site: its orientation, access, surroundings and the applicable building regulations.</p>
        <p>Layouts are then planned for natural light, cross-ventilation and efficient use of space, so that every unit is comfortable to live in and holds its value over time.</p>
      </section>

      <section className={s.vision} data-header-tone="dark">
        {/* A wide photo filling a tall phone section is cropped, so it renders far wider than the screen (about 1.78 × the section's 73vh height): ask for that width, not 100vw. */}
        <Image src="/about/story-veranda.webp" alt="A sunlit tree seen from a shaded veranda" fill sizes="max(100vw, 130vh)" />
        <div>
          <p className={s.label}>Our vision</p>
          <h2>Homes built for <br /><em>long-term value.</em></h2>
        </div>
      </section>

      <section className={s.split}>
        <div>
          <p className={s.label}>How we work</p>
          <h2>From the first <em>sketch.</em></h2>
        </div>
        <ol className={s.steps}>
          {[
            ["Site assessment", "Before any design work, we review the location, plot size, sun direction, access and approvals required for the site."],
            ["Planning and agreement", "Layout, budget and timeline are finalised with the landowner or buyer and recorded in a written agreement."],
            ["Construction and handover", "A single team manages construction and quality checks at every stage. Owners receive complete handover documents and continued after-sales support."],
          ].map(([title, text], i) => (
            <li key={title}><span>0{i + 1}</span><div><h3>{title}</h3><p>{text}</p></div></li>
          ))}
        </ol>
      </section>

      {milestones.length > 0 && (
        <section className={s.split}>
          <h2>Company <em>milestones.</em></h2>
          <ol className={s.steps}>
            {milestones.map(({ id, year, title, summary, details }) => (
              <li key={id}><span>{year}</span><div><h3>{title}</h3><p>{summary}</p>
                {details && <details><summary>Read more</summary><p>{details}</p></details>}
              </div></li>
            ))}
          </ol>
        </section>
      )}
      {stats.length > 0 && (
        <dl className={s.stats} aria-label="Our impact" data-header-tone="dark">
          {stats.map(({ label, value, suffix }) => (
            <div key={label}><dt>{label}</dt><dd>{value}{suffix}</dd></div>
          ))}
        </dl>
      )}

      <section className={s.close} data-header-tone="dark">
        <h2>Speak with <em>our team.</em></h2>
        <div>
          <Link className={s.link} href="/contact">Contact us <ArrowUpRight aria-hidden /></Link>
          <Link className={s.link} href="/projects">View projects <ArrowUpRight aria-hidden /></Link>
        </div>
      </section>
    </article>
  );
}
