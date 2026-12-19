import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import type { Project } from "@/content/projects";

/**
 * Large image + a refined feature list — not an icon grid. Omits itself
 * entirely (rather than rendering an empty shell) when the project has
 * neither a secondary image nor any feature data.
 */
export function ProjectDesignStory({ project }: { project: Project }) {
  const image = project.views?.wide ?? project.gallery[0] ?? null;
  const features = project.features ?? [];
  if (!image && features.length === 0) return null;

  return (
    // Phones get a tight rhythm (the 160px desktop padding left a big empty band under the blueprints); desktop keeps the large one.
    <Section
      spacing="lg"
      className="[--design-pad:2rem] lg:[--design-pad:3rem]"
      style={{ paddingTop: "var(--design-pad)", paddingBottom: "var(--design-pad)" }}
    >
      <Container className="lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!">
        <Reveal as="h2" className="text-label text-fg-subtle mb-10 uppercase lg:mb-6 lg:font-serif-display! lg:text-5xl! lg:font-normal! lg:tracking-tight! lg:text-accent lg:normal-case">
          The Design
        </Reveal>

        {image && (
          <Reveal className="mb-12 lg:mb-6">
            <Media
              ratio="wide"
              radius="md"
              src={image.src}
              alt={image.alt}
              sizes="100vw"
              className="object-center lg:object-[50%_38%]"
            />
          </Reveal>
        )}

        {features.length > 0 && (
          <div className="grid gap-x-12 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3">
            {features.map((feature, i) => (
              <Reveal key={feature} delay={i * 40} className="border-border border-t pt-4 lg:rounded-xl lg:border lg:bg-[#fbf6e8] lg:px-5 lg:py-3.5">
                <p className="text-body">{feature}</p>
              </Reveal>
            ))}
          </div>
        )}
      </Container>
    </Section>
  );
}
