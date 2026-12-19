"use client";

import { ArtImage } from "@/components/ui/ArtImage";
import { ArrowDown } from "lucide-react";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { useRegisterBarOverlay } from "@/components/mobile/MobileChrome";
import styles from "./Partners.module.css";

export function PartnershipHero() {
  usePageHeaderVariant("overlay");
  useRegisterBarOverlay();
  return (
    <section data-overlay-hero data-bar-hero data-header-tone="dark" className={styles.hero}>
      <ArtImage
        src="/partnership/landscape-desktop-hd.webp"
        sources={[{ media: "(width < 64rem)", src: "/partnership/landscape-mobile-hd.webp" }]}
        alt=""
        eager
        className="object-cover object-center"
      />
      <div className={styles.heroBody}>
        <p className={styles.label}>Landowners &amp; partners</p>
        <h1>Develop your land<br /><em>with us.</em></h1>
        <p className={styles.intro}>Explore a joint venture for your land or join a development as a project partner.</p>
        <div className={styles.actions}>
          <a href="#process" className={styles.primary}>For landowners <ArrowDown size={16} aria-hidden /></a>
          <a href="#investment">For investors <ArrowDown size={16} aria-hidden /></a>
        </div>
      </div>
    </section>
  );
}
