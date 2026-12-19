
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import type { FounderProfile } from "@/types/founderProfile";

export interface FounderPrinciplesProps {
  profile: FounderProfile;
}

/**
 * Leadership principles/core beliefs alongside milestones — two short
 * lists, not one long one, so "what I believe" and "what's happened" read
 * as distinct kinds of fact. Each half only renders when it has content;
 * the section itself is skipped when both are empty.
 */
export function FounderPrinciples({ profile }: FounderPrinciplesProps) {
  const hasPrinciples = profile.principles.length > 0;
  const hasHighlights = profile.highlights.length > 0;
  if (!hasPrinciples && !hasHighlights) return null;

  return (
    <Section spacing="sm" className="bg-bg lg:py-14!">
      <Container>
        <div className={hasPrinciples && hasHighlights ? "grid gap-6 lg:grid-cols-2" : ""}>
          {hasPrinciples && (
            <div className="rounded-xl border border-[#e3d9c2] bg-[#fbf8f0] p-[clamp(2rem,3vw,4rem)]">
              <Reveal as="p" className="font-serif-display text-4xl text-accent mb-4 pb-5 border-b border-[#b79a63]/50">
                Leadership Principles
              </Reveal>
              <ul className="divide-y divide-[#e3d9c2]">
                {profile.principles.map((principle, i) => (
                  <Reveal key={principle} delay={i * 60} as="li" className="text-body text-fg flex items-start gap-3 py-4">
                    <span aria-hidden className="mt-0.5 w-7 shrink-0 font-serif-display text-xl leading-none text-[#b79a63]">{String(i + 1).padStart(2, "0")}</span>
                    {principle}
                  </Reveal>
                ))}
              </ul>
            </div>
          )}

          {hasHighlights && (
            <div className="rounded-xl border border-[#e3d9c2] bg-[#fbf8f0] p-[clamp(2rem,3vw,4rem)]">
              <Reveal as="p" className="font-serif-display text-4xl text-accent mb-4 pb-5 border-b border-[#b79a63]/50">
                Milestones
              </Reveal>
              <ul className="divide-y divide-[#e3d9c2]">
                {profile.highlights.map((highlight, i) => (
                  <Reveal key={highlight} delay={i * 60} as="li" className="text-body text-fg flex items-start gap-3 py-4">
                    <span aria-hidden className="mt-1 size-2 shrink-0 rotate-45 bg-[#b79a63]" />
                    {highlight}
                  </Reveal>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Container>
    </Section>
  );
}
