"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import styles from "./Courtyard.module.css";

export function HomeHeroDesktop() {
  usePageHeaderVariant("overlay");
  return (
    <section data-overlay-hero className={styles.hero} aria-labelledby="courtyard-title">
      <div aria-hidden className={styles.photo} />
      <div aria-hidden data-header-tone="dark" className="absolute inset-x-0 top-0 h-40" />
      <div className={styles.copy}>
        <h1 id="courtyard-title">A place to<br /><em>call home.</em></h1>
        <p>Homes, joint ventures and construction in Bangladesh.</p>
        <div className="mt-7 flex items-center gap-8">
          <Link className={styles.primary} href="/projects">Explore projects <ArrowUpRight size={18} /></Link>
          <Link href="/landowners" className="underline underline-offset-4">For landowners</Link>
        </div>
      </div>
    </section>
  );
}
