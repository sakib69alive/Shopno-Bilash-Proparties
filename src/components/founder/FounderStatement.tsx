import type { FounderProfile } from "@/types/founderProfile";
import { Container } from "@/components/ui/Container";

export function FounderStatement({ profile }: { profile: FounderProfile }) {
  const { philosophy, vision, mission, statement } = profile;
  if (!philosophy && !vision && !mission && !statement) return null;

  return (
    <section className="bg-[#eaf0e6] py-10 text-accent lg:py-16">
      <Container>
        {(philosophy || vision || mission) && (
          <div className="grid gap-7 md:grid-flow-col md:auto-cols-fr md:gap-16">
            {philosophy && (
              <div>
                <h2 className="text-label uppercase tracking-widest">The Philosophy</h2>
                <p className="mt-3 max-w-xl text-lg leading-relaxed">{philosophy}</p>
              </div>
            )}
            {(vision || mission) && (
              <div>
                <h2 className="text-label uppercase tracking-widest">The Vision</h2>
                {vision && <p className="mt-3 max-w-xl text-lg leading-relaxed">{vision}</p>}
                {mission && <p className="mt-2 max-w-xl text-sm leading-relaxed text-fg-muted">{mission}</p>}
              </div>
            )}
          </div>
        )}
        {statement && (
          <figure className="mt-8 border-t border-accent/25 pt-7">
            <blockquote className="max-w-[32ch] font-serif-display text-[clamp(2.4rem,4vw,4.75rem)] leading-[1.06] text-balance">“{statement}”</blockquote>
            <figcaption className="mt-4 text-sm">{profile.name} · {profile.title}</figcaption>
          </figure>
        )}
      </Container>
    </section>
  );
}
