import { Container } from "@/components/ui/Container";
import { Divider } from "@/components/ui/Divider";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import type { Unit } from "@/content/units";

/** Same spec-sheet philosophy as <ProjectFacts>: only fields that actually exist render. */
export function UnitSpecifications({ unit }: { unit: Unit }) {
  const specs: { label: string; value: string }[] = [
    unit.unitNumber ? { label: "Unit", value: unit.unitNumber } : null,
    unit.floor !== undefined ? { label: "Floor", value: String(unit.floor) } : null,
    { label: "Type", value: unit.unitType },
    unit.area ? { label: "Area", value: unit.area } : null,
    unit.bedrooms !== undefined ? { label: "Bedrooms", value: String(unit.bedrooms) } : null,
    unit.bathrooms !== undefined ? { label: "Bathrooms", value: String(unit.bathrooms) } : null,
    unit.balconies !== undefined ? { label: "Balconies", value: String(unit.balconies) } : null,
    unit.parking !== undefined ? { label: "Parking", value: String(unit.parking) } : null,
    unit.facing ? { label: "Facing", value: unit.facing } : null,
  ].filter((f): f is { label: string; value: string } => f !== null);

  return (
    <Section spacing="sm" className="py-5!">
      <Container>
        <Divider />
        <div className="flex flex-wrap">
          {specs.map((spec, i) => (
            <Reveal
              key={spec.label}
              delay={i * 40}
              className="border-border flex-1 border-r px-4 py-5 first:pl-0 last:border-r-0"
            >
              <p className="text-label text-fg-subtle mb-2 uppercase">{spec.label}</p>
              <p className="font-serif-display text-[clamp(1.35rem,2vw,2.15rem)] leading-tight text-accent">{spec.value}</p>
            </Reveal>
          ))}
        </div>
        <Divider />
      </Container>
    </Section>
  );
}
