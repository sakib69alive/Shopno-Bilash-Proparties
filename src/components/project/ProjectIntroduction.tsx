import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import type { Project } from "@/content/projects";

export function ProjectIntroduction({ project }: { project: Project }) {
  return (
    <Section spacing="lg" aria-labelledby="project-overview-title" className="lg:py-12!">
      <Container className="lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!">
        <Reveal className="mb-10 lg:mb-5">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Projects", href: "/projects" },
              { label: project.name },
            ]}
          />
        </Reveal>

        <div className="lg:grid lg:grid-cols-[1fr_1fr] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border">
          <div className="grid content-center gap-12 lg:gap-5 lg:bg-[linear-gradient(145deg,#264a38,#183528)] lg:px-[clamp(2.25rem,4.8vw,5.5rem)] lg:py-11">
            <Reveal>
              <p className="mb-5 hidden items-center gap-3 text-xs font-semibold tracking-[.13em] text-[#f4dbab] uppercase lg:flex">
                <span aria-hidden className="h-px w-8 bg-[#c9a977]" /> Project overview
              </p>
              <h2 id="project-overview-title" className="text-display-m max-w-xl text-balance lg:font-serif-display! lg:text-[clamp(3rem,4.5vw,5rem)]! lg:leading-[.97]! lg:font-normal! lg:tracking-tight lg:text-[#fff6e5]">
                {project.concept ?? project.shortDescription}
              </h2>
            </Reveal>
            <Reveal delay={100}>
              <p className="text-body-lg text-fg-muted lg:max-w-[52ch] lg:text-[1.06rem] lg:leading-relaxed lg:text-[#f0e8d8]">{project.description}</p>
            </Reveal>
          </div>
          <Media
            src="/projects/design-study.webp"
            alt="Architectural study with a pencil sketch, terracotta screen and stone samples"
            ratio="auto"
            sizes="(min-width: 1760px) 800px, (min-width: 1024px) 46vw, 1px"
            containerClassName="hidden min-h-[23rem] lg:block xl:min-h-[28rem]"
          />
        </div>
      </Container>
    </Section>
  );
}
