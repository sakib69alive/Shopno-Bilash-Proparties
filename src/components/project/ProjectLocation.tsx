import { Container } from "@/components/ui/Container";
import { LocationMap } from "@/components/ui/LocationMap";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import type { Project } from "@/content/projects";

/**
 * Shows the project's Google Map when its `mapUrl` is set (see `lib/mapLinks.ts`),
 * otherwise a clean placeholder. Nearby places only render if the project
 * actually lists them (never invented distances, per the brief).
 */
export function ProjectLocation({ project }: { project: Project }) {
  return (
    <Section spacing="lg" background="surface" className="max-lg:py-10! lg:bg-bg lg:py-10!">
      <Container className="lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!">
        <div className="grid gap-6 lg:grid-cols-[2fr_3fr] lg:items-stretch lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-surface">
          <div className="lg:flex lg:flex-col lg:justify-center lg:bg-surface lg:px-[clamp(2rem,4vw,4.25rem)] lg:py-10">
            <Reveal as="p" className="text-label text-fg-subtle mb-6 uppercase lg:mb-4 lg:text-fg-muted">
              Location
            </Reveal>
            <Reveal delay={80}>
              <h2 className="text-h1 lg:font-serif-display! lg:text-[clamp(2.8rem,4.1vw,5rem)]! lg:leading-none! lg:font-normal! lg:tracking-tight lg:text-accent">{project.location}</h2>
            </Reveal>
            {project.locationDescription && project.locationDescription.trim() !== project.location.trim() && (
              <Reveal delay={140}>
                <p className="text-body text-fg-muted mt-5 max-w-md">
                  {project.locationDescription}
                </p>
              </Reveal>
            )}
            {!project.mapUrl && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(project.location)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent mt-4 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 lg:hidden"
              >
                Open in Google Maps
              </a>
            )}
            {project.nearbyPlaces && project.nearbyPlaces.length > 0 && (
              <Reveal delay={200} className="mt-8 flex flex-col gap-3">
                {project.nearbyPlaces.map((place) => (
                  <div
                    key={place.label}
                    className="text-body-sm text-fg-muted flex items-center justify-between border-b border-border pb-3"
                  >
                    <span>{place.label}</span>
                    {place.distance && <span className="text-fg-subtle">{place.distance}</span>}
                  </div>
                ))}
              </Reveal>
            )}
          </div>

          {/* Real map when the project has a map link (Admin → Website → Projects), else the placeholder. */}
          <Reveal delay={120} className={`lg:self-center lg:p-5 xl:p-7 ${project.mapUrl ? "" : "max-lg:hidden"}`}>
            <LocationMap mapUrl={project.mapUrl} label={project.location} />
          </Reveal>
        </div>
      </Container>
    </Section>
  );
}
