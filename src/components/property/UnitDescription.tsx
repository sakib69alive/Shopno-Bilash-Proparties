import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import type { Unit } from "@/content/units";

/** An editorial treatment of the (real, not generated) description — large statement + supporting text + feature highlights. */
export function UnitDescription({ unit }: { unit: Unit }) {
  const features = unit.features ?? [];

  if (!unit.description && features.length === 0) return null;

  return (
    <Section spacing="sm" className="py-10!">
      <Container>
        <div className="grid items-start gap-12 rounded-2xl bg-[#eef0e6] p-[clamp(2rem,4vw,4.5rem)] has-[ul]:grid-cols-[3fr_2fr]">
          <Reveal>
            <h2 className="font-serif-display text-5xl text-accent">About this property</h2>
            <p className="text-body-lg text-fg-muted mt-8 max-w-xl">{unit.description}</p>
          </Reveal>

          {features.length > 0 && (
            <Reveal delay={100}>
              <p className="text-label text-fg-subtle mb-5 uppercase">Highlights</p>
              <ul className="flex flex-col gap-3">
                {features.map((feature) => (
                  <li key={feature} className="text-body border-border border-t pt-3">
                    {feature}
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>
      </Container>
    </Section>
  );
}
