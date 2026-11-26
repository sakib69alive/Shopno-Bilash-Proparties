import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, Plus, Map, Layers } from "lucide-react";
import { PartnershipHero } from "@/components/partnership/PartnershipHero";
import { PartnershipEnquiry } from "@/components/partnership/PartnershipEnquiry";
import { capabilities, documentsNeeded, investment, jvProcess, trust, twoPaths } from "@/content/partnership";
import { projectContentRepository } from "@/features/projectContent/repository";
import s from "@/components/partnership/Partners.module.css";

export const metadata: Metadata = {
  title: "Landowners & Investment Partnerships",
  description: "Explore land joint ventures and project-specific development partnerships with Shopno Bilash Properties.",
};

export default async function LandownersPage() {
  const projects = (await projectContentRepository.list())
    .filter(p => !["completed", "handed-over", "sold-out"].includes(p.status)).slice(0, 2);
  return (
    <div className={s.page}>
      <PartnershipHero />
      <section id="paths" aria-label="Partnership options" className={s.paths}>
        {Object.values(twoPaths).map((path, i) => (
          <article key={path.anchor}>
            {i === 0 ? <Map aria-hidden /> : <Layers aria-hidden />}
            <div><p className={s.label}>{path.label}</p><h2>{path.title}</h2>
              <p>{path.description}</p>
              <a className={s.link} href={'#' + path.anchor}>{i === 0 ? "Joint venture process" : "Investment terms"} <ArrowUpRight size={17} /></a>
            </div>
          </article>
        ))}
      </section>
      <section id="process" className={s.spread}>
        <div>
          <p className={s.label}>Land joint ventures</p><h2>From evaluation<br />to handover.</h2>
          <Image className={s.study} src="/partnership/contours.webp" alt="Layered paper contours and a brass scale on a drafting table" width={1536} height={1024} sizes="(max-width: 760px) 92vw, 40vw" />
        </div>
        <div><ol className={s.steps}>{jvProcess.map((step,i) => <li key={step.title}>
          <span>{String(i+1).padStart(2,"0")}</span><div><h3>{step.title}</h3><p>{step.description}</p></div>
        </li>)}</ol><Link className={s.link} href="/contact?type=land-jv">Discuss your land <ArrowUpRight size={17} /></Link></div>
      </section>
      <section className={s.capabilities}><h2>What we bring</h2><div>{capabilities.map(item => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p></article>)}</div></section>
      <section id="investment" className={s.invest}>
        <div><p className={s.label}>For investors &amp; partners</p><h2>Investing in a development.</h2><Link className={s.link} href="/contact?type=investment">Discuss an opportunity <ArrowUpRight size={17} /></Link></div>
        <ul>{investment.points.map(point => <li key={point}>{point}</li>)}</ul>
      </section>
      {projects.length > 0 && <section className={s.projects}><div><h2>Current projects</h2><Link className={s.link} href="/projects">View all projects <ArrowUpRight size={17} /></Link></div>
        <div>{projects.map(p => <Link key={p.id} href={'/projects/' + p.slug}><div><h3>{p.name}</h3><p>{p.location}</p></div><ArrowUpRight size={20} /></Link>)}</div>
      </section>}
      <section className={s.prepare}><div><p className={s.label}>Working together</p><h2>Partnership principles</h2>
        {trust.map(item => <details key={item.title}><summary>{item.title}<Plus size={17} /></summary><p>{item.description}</p></details>)}</div>
        <div><p className={s.label}>Before you enquire</p><h2>What to prepare</h2>
        {Object.values(documentsNeeded).map(group => <details key={group.title}><summary>{group.title}<Plus size={17} /></summary><ul>{group.items.map(item => <li key={item}><Check size={16} />{item}</li>)}</ul></details>)}</div>
      </section>
      <div className={s.enquiry}><PartnershipEnquiry /></div>
    </div>
  );
}
