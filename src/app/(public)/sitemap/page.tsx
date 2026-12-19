import type { Metadata } from "next";
import { LegalHeader } from "@/components/legal/LegalPageLayout";
import s from "@/components/legal/Legal.module.css";
import Link from "next/link";
import { projectContentRepository } from "@/features/projectContent/repository";
import { newsArticles } from "@/content/news";
import type { Project } from "@/content/projects";

export const metadata: Metadata = {
  title: "Sitemap",
  description: "Every page on the Shopno Bilash Properties website, organized.",
  alternates: { canonical: "/sitemap" },
};

interface LinkGroup {
  title: string;
  links: { label: string; href: string }[];
}

/** Every href here is a route this project actually builds — checked against config/navigation.ts and src/app/(public) directly, never guessed. */
function buildGroups(projects: Project[]): LinkGroup[] {
  return [
    {
      title: "Main",
      links: [
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Founder", href: "/founder" },
        { label: "Projects", href: "/projects" },
        { label: "Properties", href: "/properties" },
        { label: "Services", href: "/services" },
        { label: "Landowners & JV", href: "/landowners" },
        { label: "Investment", href: "/landowners#investment" },
        { label: "Gallery", href: "/gallery" },
        { label: "News", href: "/news" },
        { label: "Enquire", href: "/contact" },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Company Policy", href: "/policy" },
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Terms & Conditions", href: "/terms" },
        { label: "Property Disclaimer", href: "/disclaimer" },
        { label: "Cookie Policy", href: "/cookies" },
      ],
    },
    {
      title: "Projects",
      links: projects.map((p) => ({ label: p.name, href: `/projects/${p.slug}` })),
    },
    {
      title: "News",
      links: newsArticles.map((a) => ({ label: a.title, href: `/news/${a.slug}` })),
    },
  ].filter((group) => group.links.length > 0);
}

export default async function SitemapPage() {
  const projects = await projectContentRepository.list();
  const groups = buildGroups(projects);

  return (
    <div className={s.page}>
      <LegalHeader eyebrow="Sitemap" title="Every page, in one place." intro="Browse our projects, company information and policies." />
      <nav className={[s.wrap, s.directory].join(" ")} aria-label="Sitemap">
        {groups.map(group => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.links.map(link => (
                <li key={link.href}><Link href={link.href}>{link.label}</Link></li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  );
}
