import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Divider } from "@/components/ui/Divider";
import { Reveal } from "@/components/ui/Reveal";
import { Section } from "@/components/ui/Section";
import { PROJECT_STATUS_LABEL, type Project, type ProjectStatus } from "@/content/projects";
import { UNIT_STATUS_LABEL, type Unit } from "@/content/units";
import { PARKING_TYPE_MAP } from "@/lib/parkingTypeIcons";
import { getProjectAvailability } from "@/lib/projectAvailability";
import { cn } from "@/lib/utils";

/** A plain-language rendering of the status enum — not project-specific data, just naming what the status means. */
const STATUS_NOTE: Record<ProjectStatus, string> = {
  upcoming: "Planning is underway; construction has not yet begun.",
  planning: "Currently in the planning and design phase.",
  ongoing: "Construction is actively underway.",
  "near-completion": "Nearing completion and handover.",
  completed: "Construction is complete and handed over.",
  "handed-over": "Completed and handed over to its owners.",
  "sold-out": "Fully sold — no units remain available.",
};

/**
 * Two short, visually distinct halves sharing one section: current status
 * (always shown — every project has one) and an availability preview
 * (only shown if the project actually carries unit/availability data) that
 * points toward the full property explorer rather than replicating it here.
 */
export function ProjectStatusAndAvailability({
  project,
  units = [],
  hasConstructionProgress = false,
}: {
  project: Project;
  /** Real units belonging to this project, if any exist yet — linked to directly rather than only via the generic explorer CTA. */
  units?: Unit[];
  /** Whether content/construction.ts has an entry for this project — gates the "View Construction Progress" link. */
  hasConstructionProgress?: boolean;
}) {
  const availability = getProjectAvailability(project, units);

  const hasParkingAvailability =
    project.availableParkingCar !== undefined ||
    project.totalParkingCar !== undefined ||
    project.availableParkingBike !== undefined ||
    project.totalParkingBike !== undefined;

  const hasAvailability =
    availability.available !== undefined ||
    availability.total !== undefined ||
    (project.unitTypes && project.unitTypes.length > 0) ||
    units.length > 0 ||
    hasParkingAvailability;

  return (
    <Section spacing="lg" className="lg:py-10!">
      <Container className="lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!">
        <div className={cn("lg:overflow-hidden lg:rounded-2xl lg:border lg:border-border", hasAvailability && "grid gap-12 lg:grid-cols-[minmax(0,.72fr)_minmax(0,1.28fr)] lg:gap-0")}>
          <Reveal className="lg:flex lg:flex-col lg:justify-center lg:bg-surface-raised lg:px-[clamp(2rem,4vw,4.5rem)] lg:py-9 lg:text-[#fff5e4]">
            <p className="text-label text-fg-subtle mb-6 uppercase lg:mb-4 lg:text-[#e2d3b9]">Project status</p>
            <h2 className="text-display-m lg:font-serif-display! lg:text-[clamp(3rem,5vw,5.5rem)]! lg:leading-none! lg:font-normal!">{PROJECT_STATUS_LABEL[project.status]}</h2>
            <p className="text-body text-fg-muted mt-4 max-w-md lg:text-[#f1e7d6]">{STATUS_NOTE[project.status]}</p>
            {hasConstructionProgress && (
              <Link
                href={`/projects/${project.slug}/construction`}
                className="text-button text-accent mt-6 inline-flex w-fit items-center gap-2 lg:text-[#fff5e4] lg:underline lg:underline-offset-4"
              >
                View Construction Progress <ArrowRight aria-hidden className="size-4" />
              </Link>
            )}
          </Reveal>

          {hasAvailability && (
            <Reveal delay={100} className="lg:bg-surface lg:px-[clamp(2rem,4vw,4.5rem)] lg:py-9">
              <h2 className="text-label text-fg-subtle mb-6 uppercase lg:mb-3 lg:font-serif-display! lg:text-4xl! lg:font-normal! lg:tracking-tight! lg:text-accent lg:normal-case">Availability</h2>

              {availability.available !== undefined && (
                <p className="text-display-m text-accent lg:font-serif-display! lg:text-5xl! lg:font-normal!">
                  {availability.available}
                  <span className="text-h3 text-fg-muted lg:text-base! lg:font-normal!">
                    {" "}
                    / {availability.total ?? availability.available} units
                  </span>
                </p>
              )}

              {project.unitTypes && project.unitTypes.length > 0 && (
                <div className="mt-5">
                  <Divider />
                  <div className="flex flex-wrap gap-x-6 gap-y-2 py-4 lg:gap-2 lg:py-3">
                    {project.unitTypes.map((type) => (
                      <span key={type} className="text-body-sm text-fg-muted lg:rounded-full lg:bg-surface-raised lg:px-3 lg:py-1.5 lg:text-accent">
                        {type}
                      </span>
                    ))}
                  </div>
                  <Divider />
                </div>
              )}

              {hasParkingAvailability && (
                <div className="mt-5">
                  <Divider />
                  <div className="flex flex-wrap gap-x-6 gap-y-3 py-4">
                    {(project.availableParkingCar !== undefined || project.totalParkingCar !== undefined) && (
                      <div className="flex items-center gap-2">
                        <PARKING_TYPE_MAP.car.icon aria-hidden className="text-fg-subtle size-4" />
                        <span className="text-body-sm text-fg-muted">
                          {project.availableParkingCar ?? 0}
                          {" / "}
                          {project.totalParkingCar ?? project.availableParkingCar ?? 0} {PARKING_TYPE_MAP.car.label} spaces
                        </span>
                      </div>
                    )}
                    {(project.availableParkingBike !== undefined || project.totalParkingBike !== undefined) && (
                      <div className="flex items-center gap-2">
                        <PARKING_TYPE_MAP.bike.icon aria-hidden className="text-fg-subtle size-4" />
                        <span className="text-body-sm text-fg-muted">
                          {project.availableParkingBike ?? 0}
                          {" / "}
                          {project.totalParkingBike ?? project.availableParkingBike ?? 0} {PARKING_TYPE_MAP.bike.label} spaces
                        </span>
                      </div>
                    )}
                  </div>
                  <Divider />
                </div>
              )}

              {units.length > 0 && (
                <div className="mt-5 flex flex-col gap-3 lg:gap-1.5">
                  {units.slice(0, 3).map((unit) => (
                    <Link
                      key={unit.id}
                      href={`/projects/${project.slug}/units/${unit.slug}`}
                      className="text-body-sm text-fg-muted hover:text-accent group flex items-center justify-between gap-3 border-b border-border pb-3 transition-colors lg:rounded-lg lg:border lg:bg-bg lg:px-3 lg:py-2.5 lg:hover:border-accent"
                    >
                      <span className="lg:font-semibold lg:text-accent">{unit.name}</span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className={cn("text-fg-subtle lg:rounded-full lg:px-2.5 lg:py-1 lg:text-xs lg:font-medium", {
                          "lg:bg-accent lg:text-accent-foreground": unit.status === "available",
                          "lg:bg-surface-raised lg:text-fg": unit.status === "reserved",
                          "lg:bg-surface lg:text-fg-muted": unit.status === "sold",
                        })}>{UNIT_STATUS_LABEL[unit.status]}</span>
                        <ArrowUpRight aria-hidden size={15} className="hidden lg:block" />
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              <Link
                href={`/properties?project=${encodeURIComponent(project.slug)}`}
                className={cn(buttonVariants({ size: "lg" }), "mt-8 gap-2 lg:mt-5 lg:rounded-full")}
              >
                Explore Available Units <ArrowRight aria-hidden className="size-4" />
              </Link>
            </Reveal>
          )}
        </div>
      </Container>
    </Section>
  );
}
