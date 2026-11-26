"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { StatCounter } from "@/components/home/StatCounter";
import { Container } from "@/components/ui/Container";
import { scrollToCollection } from "@/components/navigation/SmoothScroll";
import { animateScrollTo } from "@/lib/smoothScroll";

interface PropertiesHeroProps {
  availableCount: number;
  developmentCount: number;
  typeCount: number;
}

export function PropertiesHero({ availableCount, developmentCount, typeCount }: PropertiesHeroProps) {
  return (
    <Container className="pt-4 lg:pt-16">
      <section className="grid overflow-hidden rounded-2xl border border-border bg-surface lg:min-h-[26rem] lg:grid-cols-[.85fr_1.15fr] lg:rounded-3xl xl:min-h-[32rem]">
        <div className="relative isolate flex flex-col items-start justify-center overflow-hidden bg-[linear-gradient(125deg,#fbf6e8_0%,#f7f3e9_60%,#efe7d7_100%)] px-6 py-7 text-accent sm:px-9 lg:px-[clamp(2rem,4vw,5rem)] lg:py-12">
          <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-44 -z-10 h-[25rem] w-60 rotate-[22deg] rounded-t-full border border-[#a8854b]/20 outline-1 outline-offset-[14px] outline-[#a8854b]/10" />
          <p className="mb-4 flex items-center gap-3 text-[.66rem] font-semibold tracking-[.18em] text-[#665537] uppercase lg:mb-6"><span aria-hidden className="h-px w-8 bg-[#a88a57]" />The property collection</p>
          <h1 className="font-serif-display text-[clamp(2.85rem,10vw,4.5rem)] leading-[.9] tracking-[-.035em] lg:text-[clamp(4rem,6.2vw,7rem)]">Find a place<br /><em className="text-[#71583a]">of your own.</em></h1>
          <p className="mt-4 max-w-[34ch] text-[clamp(.98rem,1.1vw,1.12rem)] leading-relaxed text-[#555b50] lg:mt-6">A home to settle into, a space for your business, or land to make your own.</p>
          <a href="#property-collection" onClick={(event) => {
            const target = document.getElementById("property-collection");
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !target) return;
            const done = () => target.focus({ preventScroll: true });
            // Desktop: Lenis glide. Phones (Lenis is off): our own eased scroll, stopping a little short so it doesn't overshoot the list.
            if (scrollToCollection(target, done) || animateScrollTo(target, { extraOffset: 56, onComplete: done })) event.preventDefault();
          }} className="group mt-5 inline-flex min-h-12 items-center gap-5 rounded-full border border-[#263e30] bg-accent py-1.5 pr-1.5 pl-5 text-sm font-semibold text-[#fffaf1] shadow-sm transition-colors hover:bg-accent-strong focus-visible:outline-offset-4 lg:mt-7">
            {availableCount ? "Browse properties" : "Explore properties"} <span className="grid size-9 place-items-center rounded-full bg-[#ead9b9] text-[#23392c]"><ArrowDown size={16} aria-hidden className="motion-safe:transition-transform motion-safe:group-hover:translate-y-0.5" /></span>
          </a>
        </div>
        <div className="relative order-first aspect-[16/10] max-lg:max-h-80 lg:order-none lg:aspect-auto">
          <Image
            src="/properties/terrace.webp"
            alt="Sunlit brick arches opening onto a planted rooftop terrace"
            fill
            sizes="(min-width: 1024px) 58vw, 100vw"
            loading="eager"
            className="object-cover object-[55%_center] lg:object-center"
          />
        </div>
      </section>
      <div className="mt-4 grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-surface py-4 text-center [&>div]:px-2 [&>div>p:first-child]:text-2xl [&>div>p:last-child]:mt-1 [&>div>p:last-child]:text-xs lg:hidden">
        <StatCounter label="Available Now" value={availableCount} />
        <StatCounter label="Developments" value={developmentCount} />
        <StatCounter label="Property Types" value={typeCount} />
      </div>
    </Container>
  );
}

export function PropertiesViewing() {
  return (
    <Container className="pb-14">
      <section data-header-tone="dark" className="flex items-center justify-between gap-6 rounded-2xl bg-accent px-10 py-8 text-white">
        <h2 className="font-serif-display text-5xl">See it in person.</h2>
        <Link href="/contact?type=property" className="inline-flex items-center gap-3 rounded-xl bg-bg px-5 py-3 font-semibold text-accent transition-colors hover:bg-white">Arrange a visit <ArrowUpRight size={16} aria-hidden /></Link>
      </section>
    </Container>
  );
}
