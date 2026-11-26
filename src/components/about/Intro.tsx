"use client";

import Link from "next/link";
import { BrandBackdrop } from "@/components/about/BrandBackdrop";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/utils";
import { intro } from "@/content/about";

const CTA_PRIMARY = { label: "Explore Projects", href: "/projects" };
const CTA_SECONDARY = { label: "Contact Us", href: "/contact" };


export function Intro() {
  usePageHeaderVariant("overlay");

  return (
    <section
      data-overlay-hero
      data-header-tone="dark"

      className="relative isolate flex min-h-dvh flex-col bg-accent text-[#faf6e9]"
    >
      <BrandBackdrop />

      <Container className="relative flex flex-1 flex-col justify-end pt-32 pb-16 sm:pb-20 md:justify-center lg:justify-end lg:pb-24">
        <p
          className="hero-in text-label mb-4 text-[#e9d7b6] uppercase sm:mb-6"
          style={{ animationDelay: "0ms" }}
        >
          {intro.eyebrow}
        </p>

        <h1
          className="hero-in max-w-[13ch] font-serif-display text-[clamp(4rem,5.8vw,7rem)] leading-[.98] tracking-tight text-balance"
          style={{ animationDelay: "80ms" }}
        >
          {intro.statement}
        </h1>

        <p
          className="hero-in text-body-lg mt-6 max-w-md text-[#f2eee3]"
          style={{ animationDelay: "220ms" }}
        >
          {intro.supporting}
        </p>

        <div
          className="hero-in mt-10 flex flex-col gap-4 sm:mt-12 sm:flex-row sm:items-center"
          style={{ animationDelay: "360ms" }}
        >
          <Link href={CTA_PRIMARY.href} className={cn(buttonVariants({ size: "lg" }), "bg-[#faf6e9] text-accent hover:bg-white")}>
            {CTA_PRIMARY.label}
          </Link>
          <Link
            href={CTA_SECONDARY.href}
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "border-white/35 text-white hover:border-white/70 hover:bg-white/10",
            )}
          >
            {CTA_SECONDARY.label}
          </Link>
        </div>
      </Container>


    </section>
  );
}
