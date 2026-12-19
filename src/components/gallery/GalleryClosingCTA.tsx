import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import styles from "./GalleryClosingCTA.module.css";

export function GalleryClosingCTA() {
  return (
    <section className={styles.section} aria-labelledby="gallery-closing-title">
      <Container size="wide">
        <div className={styles.card}>
          <div className={styles.copy}>
            <h2 id="gallery-closing-title" className="font-serif-display">
              See the projects behind these images.
            </h2>
            <div className={styles.actions}>
              <Link href="/projects" className={buttonVariants({ size: "lg" })}>
                Explore Projects <ArrowUpRight aria-hidden size={18} />
              </Link>
              <Link href="/contact" className={buttonVariants({ variant: "outline", size: "lg" })}>
                Enquire
              </Link>
            </div>
          </div>
          <Media
            ratio="auto"
            src="/gallery/architectural-detail.webp"
            alt=""
            sizes="(min-width: 1024px) 45vw, 1px"
            containerClassName={styles.photo}
          />
        </div>
      </Container>
    </section>
  );
}
