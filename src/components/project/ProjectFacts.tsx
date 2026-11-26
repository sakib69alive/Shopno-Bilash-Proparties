import { Activity, Building, CalendarCheck, House, Landmark, Layers, MapPin, Ruler, type LucideIcon } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { PROJECT_STATUS_LABEL, type Project } from "@/content/projects";

/**
 * A spec-sheet, not a dashboard: only fields that actually exist on this
 * project render, each as a large value with a small label — no icons, no
 * cards, no invented placeholders for missing fields.
 */
export function ProjectFacts({ project }: { project: Project }) {
  const facts: { label: string; value: string; icon: LucideIcon }[] = [
    { label: "Location", value: project.location, icon: MapPin },
    { label: "Type", value: project.projectType, icon: Landmark },
    { label: "Status", value: PROJECT_STATUS_LABEL[project.status], icon: Activity },
    project.buildingType ? { label: "Building", value: project.buildingType, icon: Building } : null,
    project.floors ? { label: "Floors", value: String(project.floors), icon: Layers } : null,
    project.completionYear ? { label: "Completion", value: String(project.completionYear), icon: CalendarCheck } : null,
    project.totalUnits ? { label: "Total Units", value: String(project.totalUnits), icon: House } : null,
    project.area ? { label: "Area", value: project.area, icon: Ruler } : null,
  ].filter((f): f is { label: string; value: string; icon: LucideIcon } => f !== null);

  return (
    <>
      {/* Phone: compact tiles with icons — the tall spec sheet below is the desktop design. */}
      <section aria-label="Project facts" className="px-[var(--gutter)] py-6 lg:hidden">
        <dl className="bg-surface-raised border-border grid grid-cols-2 gap-x-3 gap-y-5 rounded-[var(--m-radius-hero)] border p-5">
          {facts.map(({ label, value, icon: Icon }, i) => (
            <div key={label} className={i === 0 ? "col-span-2 flex items-center gap-3" : "flex items-center gap-3"}>
              <span className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-full">
                <Icon aria-hidden className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <dt className="text-caption text-fg-subtle">{label}</dt>
                <dd className="mt-0.5 text-[0.9375rem] leading-snug font-semibold">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

    <Section spacing="md" className="hidden lg:block lg:pt-0! lg:pb-8!">
      <Container className="lg:max-w-[110rem] lg:px-[clamp(2rem,4vw,5rem)]!">
        <dl className="grid grid-cols-4 gap-px overflow-hidden rounded-2xl border border-border bg-border">
          {facts.map(({ label, value, icon: Icon }) => (
            <div key={label} className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 bg-[#fbf6e8] px-5 py-4 xl:px-7">
              <span className="row-span-2 grid size-10 place-items-center rounded-full bg-accent-soft text-accent">
                <Icon aria-hidden size={17} strokeWidth={1.65} />
              </span>
              <dt className="self-end text-xs text-fg-muted">{label}</dt>
              <dd className="self-start font-serif-display text-[clamp(1.4rem,1.9vw,2rem)] leading-tight text-accent">{value}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </Section>
    </>
  );
}
