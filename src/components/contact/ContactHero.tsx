import styles from "./ContactDesktop.module.css";
import Image from "next/image";
import { hero } from "@/content/contact";

export function ContactHero() {
  return (
    <header className={styles.hero}>
      <Image src="/contact/terracotta-detail.webp" alt="" fill unoptimized />
      <p className="text-label mb-4 uppercase tracking-widest">{hero.eyebrow}</p>
      <h1 className="font-serif-display">{hero.headline}</h1>
      <p className="text-body mt-5 max-w-[44ch]">{hero.supporting}</p>
    </header>
  );
}
