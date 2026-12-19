"use client";

import { useRegisterBarOverlay } from "@/components/mobile/MobileChrome";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { ArtImage } from "@/components/ui/ArtImage";
import { ArrowDown } from "lucide-react";
import s from "./story.module.css";

export function StoryHero() {
  useRegisterBarOverlay();
  usePageHeaderVariant("overlay");
  return (
    <section className={s.hero} data-overlay-hero data-bar-hero data-header-tone="dark">
      <ArtImage
        src="/about/story-materials.webp"
        sources={[{ media: "(max-width: 799px) and (orientation: portrait)", src: "/about/story-materials-mobile.webp" }]}
        alt=""
        eager
      />
      <div>
        <h1>About<br /><em>Shopno Bilash.</em></h1>
        <p>We develop and build residential properties in Bangladesh, working with buyers and landowners from initial planning to handover.</p>
        <a href="#approach" className={s.link}>Our approach <ArrowDown aria-hidden /></a>
      </div>
    </section>
  );
}
