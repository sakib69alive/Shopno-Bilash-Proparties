"use client";

import { useRegisterBarOverlay } from "./MobileChrome";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function HomeHeroM({ companyName }: { companyName: string }) {
  useRegisterBarOverlay();
  return (
    <section
      data-bar-hero
      aria-label={companyName}
      className="relative isolate flex min-h-[max(29rem,calc(100svh-5.5rem-env(safe-area-inset-bottom)))] flex-col justify-end overflow-hidden bg-[#162b22] text-[#faf6ec]"
    >
      <picture className="absolute inset-0 -z-20">
        {/* Portrait photo (1024×1536) made for phones: the old wide landscape was cropped to a narrow slice and scaled up, which is what looked soft. */}
        <source media="(max-width: 767px)" srcSet="/home/courtyard-mobile.webp" />
        <source media="(max-width: 1023px) and (min-resolution: 2dppx)" srcSet="/home/courtyard-wide.webp" />
        <source media="(max-width: 1023px)" srcSet="/home/courtyard.webp" />
        <img src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" alt="" fetchPriority="high" className="size-full object-cover object-center" />
      </picture>
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(11,24,17,.92),rgba(11,24,17,.67)_30%,transparent_65%,rgba(11,24,17,.48))]" />
      <div className="px-[max(1.5rem,var(--gutter))] pt-36 pb-8 sm:px-10 sm:pb-12">
        <h1 className="font-serif-display text-[clamp(3.8rem,14vw,6.8rem)] leading-[.94] tracking-tight">
          A place to <em className="block font-normal text-[#eddbb7]">call home.</em>
        </h1>
        <p className="mt-4 max-w-[30ch] text-base leading-relaxed text-[#f3efe5]">
          Homes, joint ventures and construction in Bangladesh.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href="/projects" className="inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#faf6ec] px-5 text-sm font-semibold text-accent">
            Explore our projects <ArrowUpRight aria-hidden size={16} />
          </Link>
          <Link href="/contact" className="inline-flex min-h-12 items-center text-sm font-medium underline decoration-[#eddbb7] underline-offset-4">
            Talk to us
          </Link>
        </div>
      </div>
    </section>
  );
}
