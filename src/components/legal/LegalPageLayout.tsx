import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUp, ArrowUpRight, ChevronDown } from "lucide-react";
import type { LegalPage } from "@/content/legal";
import s from "./Legal.module.css";

export function LegalHeader({ title, eyebrow, lastUpdated, intro }: Omit<LegalPage, "sections" | "lastUpdated"> & { lastUpdated?: string }) {
  return (
    <header id="legal-top" className={s.hero} data-header-tone="dark">
      <div className={s.wrap}>
        <p className={s.label}>{eyebrow}</p>
        <h1>{title}</h1>
        <div className={s.summary}>
          <p>{intro}</p>
          {lastUpdated && <p className={s.date}>Last updated {lastUpdated}</p>}
        </div>
      </div>
    </header>
  );
}

export function LegalDocument({ header, sections }: {
  header: ReactNode;
  sections: { id: string; heading: string; indexLabel?: string; content: ReactNode }[];
}) {
  const index = (
    <ol>
      {sections.map(({ id, heading, indexLabel }, i) => (
        <li key={id}>
          <a href={`#${id}`}><span aria-hidden>{String(i + 1).padStart(2, "0")}</span>{indexLabel ?? heading}</a>
        </li>
      ))}
    </ol>
  );
  return (
    <article className={s.page}>
      {header}
      <div className={`${s.wrap} ${s.layout}`}>
        <nav className={s.index} aria-label="On this page">
          <div className={s.desktop} data-lenis-prevent><p className={s.label}>On this page</p>{index}</div>
          <details className={s.mobile}>
            <summary>On this page <ChevronDown size={18} aria-hidden /></summary>
            {index}
          </details>
        </nav>
        <div className={s.body}>
          {sections.map(({ id, heading, content }) => (
            <section id={id} key={id} tabIndex={-1}>
              <h2>{heading}</h2>
              {content}
            </section>
          ))}
          <aside className={s.help}>
            <p>For questions about a specific property, include the project name and unit reference.
              Keep personal documents and payment details out of the enquiry form.</p>
            <div>
              <Link href="/contact">Enquire <ArrowUpRight size={17} aria-hidden /></Link>
              <a href="#legal-top">Back to top <ArrowUp size={16} aria-hidden /></a>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}

export function LegalPageLayout({ page }: { page: LegalPage }) {
  const used = new Set<string>(["legal-top"]);
  const sections = page.sections.map(({ heading, body, list }, i) => {
    const slug = heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `section-${i + 1}`;
    let id = slug;
    for (let n = 2; used.has(id); n++) id = `${slug}-${n}`;
    used.add(id);
    return {
      id, heading,
      content: <>
        {body.map((paragraph, j) => <p key={j}>{paragraph}</p>)}
        {list?.length ? <ul>{list.map((item, j) => <li key={j}>{item}</li>)}</ul> : null}
      </>,
    };
  });
  return <LegalDocument header={<LegalHeader {...page} />} sections={sections} />;
}
