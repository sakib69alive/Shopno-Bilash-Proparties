import Link from "next/link";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { cn } from "@/lib/utils";

/** Same dark closing-beat family as every other Enquiry CTA on the site — the generic "talk to us" case, for whichever service didn't already have a specific one. */
export function ServicesEnquiryCTA() {
  return (
    <section data-header-tone="dark" className="bg-[#203e32] relative overflow-hidden py-20 text-center">
      <Container className="relative">
        <Reveal as="p" className="text-label mb-6 text-white/60 uppercase">
          Still Not Sure?
        </Reveal>
        <Reveal delay={80}>
          <p className="font-serif-display text-[clamp(3rem,5vw,6rem)] leading-none mx-auto max-w-3xl text-balance text-white">
            Tell us what you&rsquo;re trying to do.
          </p>
        </Reveal>
        <Reveal delay={200}>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/contact?type=general" className={cn(buttonVariants({ size: "lg" }), "bg-[#faf6e9] text-accent hover:bg-white")}>
              Talk to Our Team
            </Link>
            <Link
              href="/about"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "border-white/35 text-white hover:border-white/70 hover:bg-white/10",
              )}
            >
              How We Work
            </Link>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
