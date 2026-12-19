import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { PartnershipHero } from "@/components/partnership/PartnershipHero";
import { EnquiryLink, PartnershipEnquiry, PartnershipProvider } from "@/components/partnership/PartnershipEnquiry";
import { capabilities, documentsNeeded, investment, jvProcess, trust } from "@/content/partnership";
import { projectContentRepository } from "@/features/projectContent/repository";
import s from "@/components/partnership/Partners.module.css";

export const metadata: Metadata = {
  title: "Landowners & Investment Partnerships",
  description: "Explore land joint ventures and project-specific development partnerships with Shopno Bilash Properties.",
  alternates: { canonical: "/landowners" },
};

export default async function LandownersPage() {
  const projects = (await projectContentRepository.list())
    .filter(p => !["completed", "handed-over", "sold-out"].includes(p.status)).slice(0, 2);
  return (
    <PartnershipProvider>
      <div className={s.page} data-header-tone="dark">
        <PartnershipHero />
        <div id="paths">
          <section id="process" className={s.split}>
            <div className={s.sticky}>
              <p className={s.label}>Land joint ventures</p>
              <h2>From site review<br />to <em>handover.</em></h2>
              <p className={s.copy}>You bring the land. We assess what can be built, agree on how to share the development and manage the work through handover.</p>
              <EnquiryLink kind="landowner">Discuss your land</EnquiryLink>
            </div>
            <ol className={s.steps}>
              {jvProcess.map((step,i) => <li key={step.title}>
                <span aria-hidden>{String(i+1).padStart(2,"0")}</span>
                <div><h3>{step.title}</h3><p>{step.description}</p></div>
              </li>)}
            </ol>
          </section>
        </div>
        <section id="investment" className={s.dark}>
          <div className={s.split}>
            <div>
              <p className={s.label}>Investors &amp; development partners</p>
              <h2>Partner on<br />a <em>project.</em></h2>
              <EnquiryLink kind="investor">Discuss an opportunity</EnquiryLink>
            </div>
            <ul className={s.terms}>
              {investment.points.map(point => <li key={point}>{point}</li>)}
            </ul>
          </div>
          {!!projects.length && <div className={s.projects}>
            <div><h3>Current projects</h3><Link href="/projects">View all projects <ArrowUpRight size={17} aria-hidden /></Link></div>
            {projects.map(p => <Link key={p.id} href={'/projects/' + p.slug}>
              <div><h3>{p.name}</h3><p>{p.location}</p></div><ArrowUpRight aria-hidden size={22} />
            </Link>)}
          </div>}
        </section>
        <section className={s.split}>
          <div>
            <p className={s.label}>Working together</p>
            <h2>What to <em>prepare.</em></h2>
            <p className={s.copy}>Start with the location and approximate size of your plot, or the project you have in mind. Supporting documents can be reviewed with our team at a later stage.</p>
          </div>
          <div className={s.questions}>
            {Object.values(documentsNeeded).map(group => <details key={group.title}>
              <summary>{group.title}<Plus aria-hidden /></summary>
              <ul>{group.items.map(item => <li key={item}><Check size={16} aria-hidden />{item}</li>)}</ul>
            </details>)}
            {[{title:"What we manage",items:capabilities},{title:"Partnership principles",items:trust}].map(group =>
              <details key={group.title}>
                <summary>{group.title}<Plus aria-hidden /></summary>
                {group.items.map(item => <p key={item.title}><strong>{item.title}</strong>{item.description}</p>)}
              </details>)}
          </div>
        </section>
        <PartnershipEnquiry />
      </div>
    </PartnershipProvider>
  );
}
