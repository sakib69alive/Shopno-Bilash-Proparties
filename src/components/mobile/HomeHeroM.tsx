"use client";

import Link from "next/link";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { ArrowUpRight } from "lucide-react";
import { ArtImage } from "@/components/ui/ArtImage";
import { useRegisterBarOverlay } from "./MobileChrome";
import styles from "./HomeM.module.css";

export function HomeHeroM({ companyName }: { companyName: string }) {
  useRegisterBarOverlay();
  usePageHeaderVariant("overlay");
  return (
    <section
      data-overlay-hero data-bar-hero
      aria-label={companyName}
      className="relative isolate flex min-h-[max(29rem,100svh)] flex-col justify-end overflow-hidden bg-bg text-[#ede8e0]"
    >
      <ArtImage
        pictureClassName={`${styles.photo} absolute inset-0 -z-20`}
        src="/home/courtyard-mobile.webp"
        sources={[
          { media: "(min-width: 1024px)", src: "/home/courtyard-terracotta.webp" },
          { media: "(max-width: 767px)", src: "/home/courtyard-mobile.webp" },
          { media: "(max-width: 1023px) and (min-resolution: 2dppx)", src: "/home/courtyard-wide.webp" },
          { media: "(max-width: 1023px)", src: "/home/courtyard.webp" },
        ]}
        alt=""
        eager
        className="size-full object-cover object-center"
      />
      <div aria-hidden className={styles.shade} />
      <div className={styles.intro}>
        <h1>A place to <em className="block">call home.</em></h1>
        <p className="lg:hidden">Residential development in Bangladesh.</p>
        <p className="hidden lg:block">Homes, joint ventures and construction in Bangladesh.</p>
        <div className="mt-5 flex items-center gap-8 lg:mt-7">
          <Link href="/projects" className={`${styles.action} ${styles.heroAction}`}>
            Explore projects <ArrowUpRight aria-hidden />
          </Link>
          <Link href="/landowners" className="hidden lg:inline-flex">For landowners</Link>
        </div>
      </div>
    </section>
  );
}
