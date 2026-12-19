import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import type { Unit } from "@/content/units";

export function UnitEnquiryCTA({ unit, projectName }: { unit: Unit; projectName: string }) {
  const query = new URLSearchParams({ project: projectName, unit: unit.name, type: "property" });
  return (
    <section id="enquire" className="scroll-mt-28 bg-surface py-16 text-[#fff7ea]">
      <Container className="flex items-center justify-between gap-12">
        <div>
          <p className="mb-3 text-sm">{projectName}</p>
          <h2 className="max-w-3xl font-serif-display text-5xl leading-tight">A closer look at {unit.name}</h2>
          <p className="mt-4 text-[#ebe6d9]">Ask our team about the layout, pricing or a private viewing.</p>
        </div>
        <Link href={`/contact?${query}`} className="inline-flex shrink-0 items-center gap-3 rounded-full bg-[#fff7ea] px-6 py-4 font-medium text-accent-foreground hover:bg-white">Contact the team <ArrowUpRight size={18} /></Link>
      </Container>
    </section>
  );
}
