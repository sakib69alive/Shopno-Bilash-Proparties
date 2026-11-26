"use client";

import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { Media } from "@/components/ui/Media";
import type { FounderProfile } from "@/types/founderProfile";
import styles from "./FounderHero.module.css";

export interface FounderHeroProps {
  profile: FounderProfile;
}

export function FounderHero({ profile }: FounderHeroProps) {
  usePageHeaderVariant("overlay");
  return (
    <section data-overlay-hero className="bg-bg relative overflow-hidden lg:flex lg:min-h-[max(38rem,100svh)] lg:flex-row-reverse">

      <div aria-hidden data-header-tone="dark" className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-28 lg:left-auto lg:w-[54%] bg-[linear-gradient(to_bottom,rgba(0,0,0,.55),rgba(0,0,0,.27)_38%,rgba(0,0,0,.065)_74%,transparent)] lg:h-36" />
      <div className={`${styles.portrait} relative h-[62svh] w-full overflow-hidden lg:h-auto lg:w-[54%]`}>
        <div className="absolute inset-0 bg-[#a29b9e]">
          {profile.photo ? (
            <Media
              ratio="auto"
              src={profile.photo}
              unoptimized={profile.photo === "/founder/anisur-portrait-detail.webp"}
              alt={profile.name}
              sizes="(min-width: 1024px) 54vw, 100vw"
              containerClassName="h-full bg-transparent"
              className="object-cover object-top"
            />
          ) : (
            <div className="relative h-full w-full overflow-hidden bg-[linear-gradient(155deg,var(--color-surface),var(--color-bg)_55%,var(--color-premium-soft)_130%)]">
              <svg aria-hidden className="absolute inset-0 h-full w-full opacity-[0.35]" preserveAspectRatio="none" viewBox="0 0 100 100">
                {[14, 30, 46, 62, 78].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="100" stroke="var(--color-border-strong)" strokeWidth="0.15" />
                ))}
                {[20, 42, 64, 86].map((y) => (
                  <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="var(--color-border-strong)" strokeWidth="0.15" />
                ))}
              </svg>
              <div className="border-premium/50 absolute top-1/2 left-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border" />
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 flex flex-col justify-center gap-1 px-[var(--gutter)] py-14 sm:py-16 lg:w-[46%] lg:px-16 lg:py-24 xl:px-20">
        <p className="hero-in text-label text-[#785f3b] mb-5 uppercase" style={{ animationDelay: "0ms" }}>
          The Person Behind The Vision
        </p>

        <h1 className="hero-in font-display font-semibold text-[clamp(3.5rem,4.5vw,6rem)] leading-[1.02] text-fg text-balance" style={{ animationDelay: "120ms" }}>
          {profile.name}
        </h1>

        <div className="hero-in mt-5 flex items-center gap-3" style={{ animationDelay: "220ms" }}>
          <span aria-hidden className="bg-premium h-px w-8" />
          <p className="text-label text-fg-muted uppercase">{profile.title}</p>
        </div>

        {profile.intro && (
          <p className="hero-in text-body-lg text-fg-muted mt-8 max-w-md" style={{ animationDelay: "340ms" }}>
            {profile.intro}
          </p>
        )}
      </div>
    </section>
  );
}
