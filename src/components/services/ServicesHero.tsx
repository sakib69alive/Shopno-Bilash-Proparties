import { Container } from "@/components/ui/Container";
import { hero } from "@/content/services";
import { ServiceIndex } from "./ServiceIndex";

export function ServicesHero() {
  return (
    <section className="bg-bg text-accent">
      <Container className="grid gap-9 pt-10 pb-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center lg:gap-[6vw] lg:min-h-[calc(100svh-4rem)] lg:pt-20 lg:pb-16">
        <div>
          <p className="mb-5 flex items-center gap-3 text-label uppercase tracking-widest before:h-px before:w-10 before:bg-[#aa9168]">{hero.eyebrow}</p>
          <h1 className="font-serif-display text-[clamp(4.1rem,7.5vw,8.8rem)] leading-[.94] tracking-tight">
            What we <em className="block font-normal text-[#556c56]">actually do.</em>
          </h1>
          <p className="mt-7 max-w-md text-base leading-relaxed text-fg-muted lg:text-lg">{hero.supporting}</p>
        </div>
        <div className="hidden lg:block"><ServiceIndex /></div>
      </Container>
    </section>
  );
}
