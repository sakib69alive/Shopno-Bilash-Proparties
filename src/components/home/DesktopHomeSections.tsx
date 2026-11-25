import Link from "next/link";
import { ArrowUpRight, Building2, Handshake, HardHat, House, TrendingUp, ClipboardCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import { capabilities, trust } from "@/content/home";
import { PROJECT_STATUS_LABEL, type Project } from "@/content/projects";
import { cn } from "@/lib/utils";

const serviceIcons = [Building2, HardHat, House, Handshake, TrendingUp, ClipboardCheck];

export function DesktopHomeSections({ projects }: { projects: Project[] }) {
  return (
    <>
      {projects.length > 0 && (
        <section aria-labelledby="selected-title" className="bg-[#fbfaf7] py-20 text-[#172a3c] xl:py-24">
          <Container size="content">
            <div className="mb-9 flex items-end justify-between gap-8">
              <h2 id="selected-title" className="font-serif-display text-6xl leading-none tracking-[-0.035em] xl:text-7xl">Selected developments</h2>
              <Link href="/projects" className="inline-flex shrink-0 items-center gap-2 border-b border-current pb-1 text-sm font-semibold">
                View all projects <ArrowUpRight aria-hidden className="size-4" />
              </Link>
            </div>
            <div className={cn("grid gap-5 xl:gap-8", projects.length === 1 ? "max-w-2xl" : projects.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
              {projects.map((project) => (
                  <Link key={project.id} href={`/projects/${project.slug}`} className="group block">
                    {project.coverImage?.src && (
                      <Media
                        src={project.coverImage.src}
                        alt={project.coverImage.alt}
                        ratio="auto"
                        sizes={projects.length < 3 ? "(min-width: 1024px) 50vw, 1px" : "(min-width: 1024px) 32vw, 1px"}
                        containerClassName="aspect-[4/3] rounded-sm bg-[#e8e1d4]"
                        className="transition-transform duration-500 motion-safe:group-hover:scale-105"
                      />
                    )}
                    <div className="mt-4 flex items-start justify-between gap-3 border-b border-[#dedbd3] pb-5">
                      <div>
                        <h3 className="font-display text-2xl leading-tight font-bold tracking-tight">{project.name}</h3>
                        <p className="mt-2 text-sm text-[#526071]">{project.location} · {PROJECT_STATUS_LABEL[project.status]}</p>
                      </div>
                      <ArrowUpRight aria-hidden className="mt-1 size-5 shrink-0 text-[#29435b]" />
                    </div>
                  </Link>
              ))}
            </div>
          </Container>
        </section>
      )}
      <section aria-labelledby="services-title" className="bg-[#f3efe7] py-20 text-[#172a3c] xl:py-24">
        <Container size="content" className="grid grid-cols-[0.7fr_1.3fr] items-start gap-12">
          <div>
            <h2 id="services-title" className="font-serif-display max-w-[12ch] text-6xl leading-none tracking-[-0.035em] xl:text-7xl">From land to handover.</h2>
            <p className="mt-5 max-w-xs text-base leading-relaxed text-[#526071]">One team for development, construction and the decisions in between.</p>
            <Link href="/services" className="mt-6 inline-flex items-center gap-2 border-b border-current pb-1 text-sm font-semibold">
              Our services <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {capabilities.map((service, index) => {
              const Icon = serviceIcons[index];
              return (
                <Link key={service.title} href={service.links[0].href} className="rounded-sm border border-[#ddd5c6] bg-[#fbfaf7] p-6 transition-colors hover:border-[#847963]">
                  <Icon aria-hidden className="size-5 text-[#29435b]" />
                  <h3 className="mt-4 font-display text-lg font-bold">{service.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#526071]">{service.description}</p>
                </Link>
              );
            })}
          </div>
        </Container>
      </section>
      <section aria-labelledby="approach-title" className="bg-[#fbfaf7] py-20 text-[#172a3c] xl:py-24">
        <Container size="content">
          <h2 id="approach-title" className="font-serif-display text-6xl leading-none tracking-[-0.035em] xl:text-7xl">How we work</h2>
          <div className="mt-8 grid grid-cols-3 gap-8 border-t border-[#dedbd3] pt-7">
            {trust.pillars.map((pillar) => (
              <div key={pillar.title}>
                <h3 className="font-display text-xl font-bold">{pillar.title}</h3>
                <p className="mt-2 max-w-[34ch] text-base leading-relaxed text-[#526071]">{pillar.description}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
