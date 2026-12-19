import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Plus, ScanSearch, DraftingCompass, HardHat, KeyRound } from "lucide-react";
import { services } from "@/content/services";
import { StudioHero } from "./StudioHero";
import s from "./services.module.css";

export const metadata: Metadata = {
  title: "Services",
  description: "Explore property development, construction, sales, landowner partnerships, investment opportunities and project management at Shopno Bilash Properties.",
  alternates: { canonical: "/services" },
};

const enquiries: Record<string, string> = {
  "property-development": "project",
  "property-sales": "property",
  "landowner-partnerships": "land-jv",
  "investment-opportunities": "investment",
};

const stages = [
  { title: "Discover", icon: ScanSearch, text: "We assess the land, its surroundings, approvals and market demand." },
  { title: "Plan", icon: DraftingCompass, text: "Layout, budget and timeline are agreed and documented in writing." },
  { title: "Build", icon: HardHat, text: "Our team manages construction and carries out quality checks at each stage." },
  { title: "Deliver", icon: KeyRound, text: "Units are handed over with complete documentation and after-sales support." },
];

export default function ServicesPage() {
  return (
    <div className={s.page} data-header-tone="dark">
      <StudioHero />
      <section id="expertise" className={s.wrap}>
        <h2>Our <em>expertise.</em></h2>
        <div className={s.grid}>
          {services.map(service => (
            <details id={service.id} key={service.id}>
              <summary>
                <span className={s.photo}>
                  <Image src={`/services/${service.id}.webp`} fill sizes="(min-width: 1024px) 50vw, 100vw" alt="" />
                </span>
                <span className={s.title}>{service.title}<Plus aria-hidden /></span>
                <span className={s.description}>{service.description}</span>
              </summary>
              <div className={s.more}>
                <ul>{service.handles.map(item => <li key={item}>{item}</li>)}</ul>
                <Link href={service.ctaHref}>{service.ctaLabel} <ArrowUpRight size={16} aria-hidden /></Link>
                {enquiries[service.id] && (
                  <Link href={`/contact?type=${enquiries[service.id]}`}>Enquire <ArrowUpRight size={16} aria-hidden /></Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </section>
      <section className={s.process}>
        <div className={s.wrap}>
          <h2>How we <em>work.</em></h2>
          <ol>
            {stages.map(({title, icon: Icon, text}) => (
              <li key={title}>
                <Icon aria-hidden strokeWidth={1.25} size={32} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className={s.end}>
        <h2>Discuss your <em>requirements.</em></h2>
        <Link className={s.action} href="/contact?type=general">Send an enquiry <ArrowUpRight size={18} aria-hidden /></Link>
      </section>
    </div>
  );
}
