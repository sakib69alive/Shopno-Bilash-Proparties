import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import { Reveal } from "@/components/ui/Reveal";
import { SkylineBars } from "@/components/ui/SkylineBars";
import { cn } from "@/lib/utils";
import type { Project } from "@/content/projects";

/** The closing beat of the case study — named after the project, not a generic contact box. */
export function ProjectEnquiryCTA({ project, hasUnits = true }: { project: Project; hasUnits?: boolean }) {
  const enquiryHref = `/contact?project=${encodeURIComponent(project.name)}&type=project`;
  const propertiesHref = `/properties?project=${encodeURIComponent(project.slug)}`;

  return (
    <>
      <section aria-labelledby="project-enquiry-title" className="hidden bg-bg py-12 lg:block">
        <Container className="max-w-[110rem] px-[clamp(2rem,4vw,5rem)]!">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] overflow-hidden rounded-3xl border border-border">
            <Media
              src="/projects/visit.webp"
              alt="Sunlit courtyard seen through an open walnut doorway"
              ratio="auto"
              sizes="(min-width: 1760px) 780px, 45vw"
              containerClassName="min-h-[24rem]"
              className="object-[50%_55%]"
            />
            <div data-header-tone="dark" className="flex flex-col items-start justify-center bg-surface px-[clamp(2.25rem,4.5vw,5rem)] py-12 text-[#fff6e5]">
              <h2 id="project-enquiry-title" className="font-serif-display text-[clamp(3.75rem,5.3vw,6.25rem)] leading-[.92] font-normal tracking-tight">
                See it for <em className="text-fg-muted">yourself.</em>
              </h2>
              <p className="mt-5 max-w-[43ch] leading-relaxed text-[#f0e7d5]">
                Ask us about {project.name} or arrange a visit with our team.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={enquiryHref} className="group inline-flex min-h-12 items-center gap-4 rounded-full bg-accent py-1.5 pr-1.5 pl-4 text-sm font-semibold text-accent-foreground hover:bg-accent-strong">
                  Request information
                  <span className="grid size-9 place-items-center rounded-full bg-bg text-[#fff6e5]">
                    <ArrowUpRight aria-hidden size={16} className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
                  </span>
                </Link>
                {hasUnits && (
                  <Link href={propertiesHref} className="inline-flex min-h-12 items-center gap-3 rounded-full border border-border-strong px-4 text-sm font-semibold hover:bg-white/10">
                    Explore units <ArrowUpRight aria-hidden size={16} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </Container>
      </section>
      <section data-header-tone="dark" className="bg-fg max-lg:bg-surface-raised max-lg:border-border max-lg:border-y relative mx-3 overflow-hidden rounded-[var(--m-radius-hero)] py-24 text-center sm:py-32 lg:hidden">
        <SkylineBars className="pointer-events-none absolute inset-0 hidden h-full w-full text-white/10 sm:block" />
        <Container className="relative">
          <Reveal as="p" className="text-label mb-6 text-white/60 uppercase">
            Interested?
          </Reveal>
          <Reveal delay={80}>
            <p className="text-display-l mx-auto max-w-3xl text-balance text-white">
              Let&rsquo;s talk about {project.name}.
            </p>
          </Reveal>
          <Reveal delay={200}>
            <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
              <Link
                href={enquiryHref}
                className={buttonVariants({ size: "lg" })}
              >
                Request Information
              </Link>
              {hasUnits && (
                <Link
                  href={propertiesHref}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "border-white/35 text-white hover:border-white/70 hover:bg-white/10",
                  )}
                >
                  Explore Available Units
                </Link>
              )}
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
