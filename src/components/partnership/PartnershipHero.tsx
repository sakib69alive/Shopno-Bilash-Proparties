"use client";

import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { useRegisterBarOverlay } from "@/components/mobile/MobileChrome";
import styles from "./Partners.module.css";

export function PartnershipHero() {
  usePageHeaderVariant("overlay");
  useRegisterBarOverlay();
  return (
    <section data-overlay-hero data-bar-hero data-header-tone="dark" className={styles.hero}>
      <picture>
        <source media="(width < 64rem)" srcSet="/partnership/landscape-mobile-hd.webp" />
        <Image
          src="/partnership/landscape-desktop-hd.webp"
          alt=""
          fill
          unoptimized
          loading="eager"
          fetchPriority="high"
          className="object-cover object-center"
        />
      </picture>
      <div className={styles.heroBody}>
        <h1>Landowners <em>&amp; Partners</em></h1>
        <p>Explore a joint venture for your land, or take part in a project as a development partner.</p>
        <div className={styles.actions}>
          <a href="#enquiry" className={styles.primary}>Discuss a partnership <ArrowUpRight size={17} /></a>
          <a href="#paths">Explore the options <ArrowDown size={16} /></a>
        </div>
      </div>
    </section>
  );
}
