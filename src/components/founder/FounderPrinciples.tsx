import { BadgeCheck, Milestone } from "lucide-react";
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
            <div className="rounded-2xl border border-border bg-[#f1f0e6] p-[clamp(2rem,3vw,4rem)]">
              <Reveal as="p" className="font-serif-display text-4xl text-accent mb-6">
                Leadership Principles
              </Reveal>
              <ul className="divide-y divide-border">
                {profile.principles.map((principle, i) => (
                  <Reveal key={principle} delay={i * 60} as="li" className="text-body text-fg flex items-start gap-3 py-4">
                    <BadgeCheck aria-hidden className="text-premium mt-0.5 size-5 shrink-0" />
                    {principle}
                  </Reveal>
                ))}
              </ul>
            </div>
          )}

          {hasHighlights && (
            <div className="rounded-2xl border border-border bg-[#f1f0e6] p-[clamp(2rem,3vw,4rem)]">
              <Reveal as="p" className="font-serif-display text-4xl text-accent mb-6">
                Milestones
              </Reveal>
              <ul className="divide-y divide-border">
                {profile.highlights.map((highlight, i) => (
                  <Reveal key={highlight} delay={i * 60} as="li" className="text-body text-fg flex items-start gap-3 py-4">
                    <Milestone aria-hidden className="text-fg-muted mt-0.5 size-5 shrink-0" />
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
