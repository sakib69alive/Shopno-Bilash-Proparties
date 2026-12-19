import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { pathways } from "@/content/services";

/**
 * The practical payoff of the whole page: "here's what you actually came
 * for" as a short list of real intents mapped to real destinations, so a
 * visitor never has to reverse-engineer which service applies to them.
 */
export function ServicesPathways() {
  return (
    <Section spacing="md">
      <Container>
        <Reveal as="p" className="font-serif-display text-5xl text-accent mb-8">
          Not Sure Where to Start?
        </Reveal>

        <div className="grid grid-cols-2 gap-4">
          {pathways.map((pathway, i) => (
            <Reveal key={pathway.prompt} delay={i * 60}>
              <Link
                href={pathway.href}
                className="group flex h-full flex-col items-start justify-between gap-4 rounded-xl border border-border bg-[#f2efe5] px-7 py-6 transition-colors hover:bg-[#e8eddf]"
              >
                <span className="font-serif-display text-3xl text-accent">{pathway.prompt}</span>
                <span className="text-button text-accent inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
                  {pathway.label}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform duration-200 ease-[var(--ease-standard)] group-hover:translate-x-1"
                  />
                </span>
              </Link>

            </Reveal>
          ))}
        </div>
      </Container>
    </Section>
  );
}
