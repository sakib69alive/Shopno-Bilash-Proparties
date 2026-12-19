"use client";

import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import Link from "next/link";
import { ArtImage } from "@/components/ui/ArtImage";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { useRegisterBarOverlay } from "@/components/mobile/MobileChrome";
import styles from "./Collection.module.css";

export function PropertiesHero({ availableCount }: { availableCount: number }) {
  usePageHeaderVariant("overlay");
  // Phones: the top bar stays clear over the photo and turns solid once the hero scrolls out from behind it.
  useRegisterBarOverlay();
  return (
    <section data-overlay-hero data-bar-hero data-header-tone="dark" className={styles.hero}>
      <ArtImage
        src="/properties/keys.webp"
        sources={[{ media: "(max-width: 639px)", src: "/properties/keys-mobile.webp" }]}
        alt=""
        eager
        className="object-cover"
      />
      <Container className="relative">
        <p className="mb-4 text-[11px] font-semibold tracking-[.2em] uppercase">Properties</p>
        <h1>Find your next<br /><em>property.</em></h1>
        {availableCount > 0 && <p className="mt-5 text-sm text-white/85 sm:text-base">{availableCount} {availableCount === 1 ? "property" : "properties"} available now</p>}
      </Container>
    </section>
  );
}

export function PropertiesViewing() {
  return (
    <Container className="pb-14">
      <section className={styles.visit}>
        <h2>Book a <em>site visit.</em></h2>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/projects" className="py-3 text-sm">Browse projects</Link>
          <Link href="/contact?type=property" className="inline-flex items-center gap-3 rounded-full bg-[#161513] px-5 py-3 text-sm font-semibold text-white hover:bg-black">Arrange a visit <ArrowUpRight size={16} aria-hidden /></Link>
        </div>
      </section>
    </Container>
  );
}
