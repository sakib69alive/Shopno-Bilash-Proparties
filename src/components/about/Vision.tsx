import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { vision } from "@/content/about";

/** Left-aligned, not centered — deliberately different rhythm from the homepage's centered <CompanyStatement>. */
export function Vision() {
  return (
    <Section spacing="sm">
      <Container>
        <div className="grid overflow-hidden rounded-2xl bg-accent text-[#faf6ea] lg:grid-cols-[1fr_1fr]">
          <div className="self-center p-[clamp(2.5rem,5vw,6rem)]">
            <Reveal as="p" className="text-label text-[#e5cfaa] mb-6 uppercase">
              Our Vision
            </Reveal>
            <Reveal delay={80}>
              <p className="font-serif-display text-[clamp(2.7rem,3.6vw,4.5rem)] leading-[1.05] tracking-tight">{vision}</p>
            </Reveal>
          </div>

          <Reveal delay={120} className="hidden lg:block">
            <div aria-hidden className="h-full min-h-[25rem] bg-[url(/home/courtyard-light.webp)] bg-cover bg-center" />
          </Reveal>
        </div>
      </Container>
    </Section>
  );
}
