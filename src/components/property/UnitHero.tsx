import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { SaveButton } from "@/components/saved/SaveButton";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import type { Project } from "@/content/projects";
import type { Unit } from "@/content/units";
import { UnitStatusTag } from "./UnitStatusTag";

export function UnitHero({ unit, project, planHref }: { unit: Unit; project: Project; planHref?: string }) {
  return (
    <Container data-listing-detail className="pt-16 pb-7">
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-3 text-sm text-fg-muted">
        <Link href="/properties" className="hover:underline">Properties</Link>
        <span aria-hidden>/</span>
        <Link href={`/projects/${project.slug}`} className="hover:underline">{project.name}</Link>
      </nav>
      <div className="grid grid-cols-[1.5fr_1fr] overflow-hidden rounded-2xl bg-surface text-fg">
        <div className="relative">
          <Media ratio="auto" containerClassName="h-full min-h-[32rem]" src={unit.coverImage.src}
            alt={unit.coverImage.alt} sizes="55vw" />
          <SaveButton id={unit.id} name={unit.name} className="absolute right-5 top-5" />
        </div>
        <div className="flex min-w-0 flex-col justify-center px-[clamp(2rem,4vw,5rem)] py-14">
          <p className="mb-5 text-sm text-[#dfdac9]">{unit.unitType} · {project.location}</p>
          <h1 className="font-serif-display text-[clamp(3.5rem,5.6vw,7rem)] leading-[.98] tracking-tight [overflow-wrap:anywhere]">{unit.name}</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed">{unit.shortDescription}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/25 pt-5">
            <UnitStatusTag status={unit.status} className="rounded-full bg-[#f8f5ec] px-3 py-1.5 text-accent-foreground" />
            {unit.price && <strong className="text-2xl font-medium">{unit.price}</strong>}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link href="#enquire" className="inline-flex items-center gap-3 rounded-full bg-[#f8f5ec] px-5 py-3 font-medium text-accent-foreground hover:bg-white">Enquire about this property <ArrowUpRight size={16} /></Link>
            {planHref && <a href={planHref} className="inline-flex items-center gap-2 underline underline-offset-4">View floor plan <ArrowDown size={15} /></a>}
          </div>
        </div>
      </div>
    </Container>
  );
}
