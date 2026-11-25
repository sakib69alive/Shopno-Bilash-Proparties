import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { closing } from "@/content/about";

/** Final beat of the page — one statement, two ways to act on it. */
export function Closing() {
  return (
    <Section spacing="md" className="bg-[#e9ede3]">
      <Container size="narrow" className="text-center">
        <Reveal>
          <p className="font-serif-display text-[clamp(2.8rem,4vw,4.75rem)] font-normal leading-[1.04] tracking-tight text-accent text-balance">{closing.statement}</p>
        </Reveal>
        <Reveal delay={120}>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/projects" className={buttonVariants({ size: "lg" })}>
              Explore Projects
            </Link>
            <Link href="/contact" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Get in Touch
            </Link>
          </div>
        </Reveal>
      </Container>
    </Section>
  );
}
