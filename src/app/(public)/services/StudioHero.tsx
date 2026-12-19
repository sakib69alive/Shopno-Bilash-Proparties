"use client";

import { ArtImage } from "@/components/ui/ArtImage";
import { ArrowDown } from "lucide-react";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import s from "./services.module.css";

export function StudioHero() {
  usePageHeaderVariant("overlay");
  return (
    <section className={s.hero} data-overlay-hero>
      <ArtImage
        src="/services/studio.webp"
        sources={[{ media: "(max-width: 700px)", src: "/services/studio-mobile.webp" }]}
        alt=""
        eager
      />
      <div className={s.wrap}>
        <p>Services</p>
        <h1>End-to-end property<br /><em>development.</em></h1>
        <a href="#expertise" className={s.action}>Explore services <ArrowDown aria-hidden size={17} /></a>
      </div>
    </section>
  );
}
