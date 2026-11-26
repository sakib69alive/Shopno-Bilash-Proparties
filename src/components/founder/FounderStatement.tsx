import type { FounderProfile } from "@/types/founderProfile";
import { Container } from "@/components/ui/Container";

export function FounderStatement({ profile }: { profile: FounderProfile }) {
  const { philosophy, vision, mission, statement } = profile;
  if (!philosophy && !vision && !mission && !statement) return null;

  return (
    <section className="bg-surface py-14 text-accent lg:py-24">
      <Container>
        {(philosophy || vision || mission) && (
          <div className="grid gap-10 md:grid-cols-2 md:gap-20">
            {philosophy && (
              <div className="border-t border-[#b79a63] pt-6">
                <h2 className="text-label tracking-[0.2em] text-[#785f3b] uppercase">The Philosophy</h2>
                <p className="mt-5 max-w-lg font-serif-display text-[clamp(1.75rem,2.3vw,2.5rem)] leading-[1.2]">{philosophy}</p>
              </div>
            )}
            {(vision || mission) && (
              <div className="border-t border-[#b79a63] pt-6">
                <h2 className="text-label tracking-[0.2em] text-[#785f3b] uppercase">The Vision</h2>
                {vision && <p className="mt-5 max-w-lg font-serif-display text-[clamp(1.75rem,2.3vw,2.5rem)] leading-[1.2]">{vision}</p>}
                {mission && <p className="mt-4 max-w-md text-base leading-relaxed text-fg-muted">{mission}</p>}
              </div>
            )}
          </div>
        )}
        {statement && (
          <figure className="mx-auto mt-16 max-w-4xl text-center lg:mt-24">
            <span aria-hidden className="block font-serif-display text-[6rem] leading-[0.5] text-[#b79a63]">“</span>
            <blockquote className="mt-6 font-serif-display text-[clamp(2.2rem,3.6vw,4rem)] leading-[1.12] text-balance">{statement}</blockquote>
            <figcaption className="mt-8 flex items-center justify-center gap-4 text-label tracking-[0.18em] text-fg-muted uppercase">
              <span aria-hidden className="h-px w-8 bg-[#b79a63]" />
              {profile.name} · {profile.title}
              <span aria-hidden className="h-px w-8 bg-[#b79a63]" />
            </figcaption>
          </figure>
        )}
      </Container>
    </section>
  );
}
