import { MoreHorizontal } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { storyFallback } from "@/content/about";
import { MilestoneEntry } from "./MilestoneEntry";
import type { CompanyMilestone } from "@/types/companyMilestone";

/**
 * Two states, same as <FeaturedDevelopment> on the homepage: a real,
 * admin-authored timeline (Admin → Content → Our Story) once entries exist,
 * or an honest narrative paragraph instead of inventing history while
 * it's empty.
 */
export function OurStory({ milestones }: { milestones: CompanyMilestone[] }) {
  return (
    <Section spacing="md">
      <Container>
        <Reveal as="p" className="text-label text-fg-subtle mb-8 uppercase">
          Our Story
        </Reveal>

        {milestones.length > 0 ? (
          <div className="grid gap-12 lg:grid-cols-[3fr_2fr] lg:gap-16">
            <div>
              {milestones.map((milestone, i) => (
                <MilestoneEntry
                  key={milestone.id}
                  milestone={milestone}
                  delay={i * 80}
                  isLast={i === milestones.length - 1}
                />
              ))}

              {/* Closes the rail with an open-ended "to be continued" beat instead of
                  just stopping — also keeps the column from trailing off into bare
                  whitespace under a short list. */}
              <Reveal delay={milestones.length * 80} className="flex gap-6 sm:gap-8">
                <span
                  aria-hidden
                  className="text-fg-subtle border-border-strong flex size-12 shrink-0 items-center justify-center rounded-full border border-dashed sm:size-14"
                >
                  <MoreHorizontal className="size-5 sm:size-6" />
                </span>
                <p className="text-body text-fg-subtle max-w-lg pt-1 italic">
                  Every year adds a new chapter — the next one is already underway.
                </p>
              </Reveal>
            </div>
            <Reveal delay={120} className="hidden lg:block">
              <div className="sticky top-32">
                <div aria-hidden className="aspect-[4/3] rounded-2xl bg-[url(/projects/design-study.webp)] bg-cover bg-center" />

                {/* Grounds the motif in the real data next to it instead of leaving
                    it as unlabelled decoration — also what actually fills the
                    column, since the graphic alone falls short of the timeline's
                    height once there are more than a couple of entries. */}
                <div className="border-border-strong mt-8 border-t pt-6">
                  <p className="text-body text-fg-muted max-w-sm">
                    A timeline built one real milestone at a time — not a marketing
                    checkpoint added for the sake of one.
                  </p>
                  <div className="mt-6 flex gap-10">
                    <div>
                      <p className="text-h3 text-accent tabular-nums">{milestones.length}</p>
                      <p className="text-label text-fg-subtle mt-1 uppercase">Chapters told</p>
                    </div>
                    <div>
                      <p className="text-h3 text-accent tabular-nums">{milestones[0]?.year}</p>
                      <p className="text-label text-fg-subtle mt-1 uppercase">Since</p>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        ) : (
          <div className="grid items-center gap-12 lg:grid-cols-[3fr_2fr] lg:gap-16">
            <Reveal>
              <p className="font-serif-display text-[clamp(2rem,3vw,3.5rem)] leading-[1.15] tracking-tight text-accent">{storyFallback}</p>
            </Reveal>
            <Reveal delay={120} className="hidden lg:block">
              <div aria-hidden className="aspect-[4/3] rounded-2xl bg-[url(/projects/design-study.webp)] bg-cover bg-center" />
            </Reveal>
          </div>
        )}
      </Container>
    </Section>
  );
}
