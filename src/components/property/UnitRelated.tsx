import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import { UnitStatusTag } from "./UnitStatusTag";
import type { Unit } from "@/content/units";

export function UnitRelated({ units, projectSlug }: { units: Unit[]; projectSlug: string }) {
  if (units.length === 0) return null;

  return (
    <section className="py-14">
      <Container>
        <h2 className="mb-6 font-serif-display text-5xl text-accent">More in this development</h2>
        <div className="grid grid-cols-3 gap-5">
          {units.slice(0, 3).map((unit) => (
            <Link key={unit.id} href={`/projects/${projectSlug}/units/${unit.slug}`}
              className="group overflow-hidden rounded-2xl border border-border bg-surface-raised hover:border-accent">
              <Media ratio="wide" src={unit.coverImage.src} alt={unit.coverImage.alt} sizes="32vw"
                className="motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif-display text-3xl text-accent">{unit.name}</h3>
                  <ArrowUpRight aria-hidden className="mt-1 size-5 shrink-0 text-accent" />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
                  <span>{unit.unitType}</span>
                  <UnitStatusTag status={unit.status} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
