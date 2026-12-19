import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectLocation } from "@/components/project/ProjectLocation";
import { DesktopOnly } from "@/components/mobile/DesktopOnly";
import { UnitDetailM } from "@/components/mobile/UnitDetailM";
import { Gallery } from "@/components/ui/Gallery";
import { UnitDescription } from "@/components/property/UnitDescription";
import { UnitEnquiryCTA } from "@/components/property/UnitEnquiryCTA";
import { demoUnitPlanRooms } from "@/content/demoUnitPlanRooms";
import { UnitFloorPlan } from "@/components/property/UnitFloorPlan";
import { MediaExperience } from "@/components/media/MediaExperience";
import { UnitHero } from "@/components/property/UnitHero";
import { UnitProjectContext } from "@/components/property/UnitProjectContext";
import { UnitRelated } from "@/components/property/UnitRelated";
import { UnitSpecifications } from "@/components/property/UnitSpecifications";
import { findProjectContentBySlug } from "@/features/projectContent/repository";
import { unitContentRepository, findUnitContentBySlug } from "@/features/unitContent/repository";

interface PageProps {
  params: Promise<{ slug: string; unitSlug: string }>;
}

// No `generateStaticParams` — units are now admin-editable (Website CMS),
// so this route is fully dynamic, same reasoning as the Projects CMS
// migration removing it from `/projects/[slug]`.

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, unitSlug } = await params;
  const unit = await findUnitContentBySlug(slug, unitSlug);
  if (!unit) return {};

  return {
    title: unit.name,
    description: unit.shortDescription,
    alternates: { canonical: `/projects/${slug}/units/${unit.slug}` },
    openGraph: {
      title: unit.name,
      description: unit.shortDescription,
      type: "website",
      images: [{ url: unit.coverImage.src }],
    },
  };
}

export default async function UnitDetailsPage({ params }: PageProps) {
  const { slug, unitSlug } = await params;
  const [project, foundUnit, allUnits] = await Promise.all([
    findProjectContentBySlug(slug),
    findUnitContentBySlug(slug, unitSlug),
    unitContentRepository.list(),
  ]);

  if (!project || !foundUnit) notFound();
  const demoRooms = demoUnitPlanRooms(foundUnit);
  const unit = demoRooms ? { ...foundUnit, floorPlanRooms: demoRooms } : foundUnit;

  const otherUnits = allUnits.filter((u) => u.projectSlug === slug && u.id !== unit.id);

  return (
    <>
      <UnitDetailM unit={unit} project={project} otherUnits={otherUnits}>
        {project.mapUrl && <ProjectLocation project={project} />}
      </UnitDetailM>
      <DesktopOnly>
        <UnitHero unit={unit} project={project} planHref={unit.floorPlan ? "#unit-layout" : undefined} />
        <UnitSpecifications unit={unit} />
        {unit.floorPlan && <div id="unit-layout" className="scroll-mt-24"><UnitFloorPlan unit={unit} /></div>}
        <UnitDescription unit={unit} />
        <Gallery images={unit.gallery} label="Inside the property" projectLayout />
        <MediaExperience videoUrl={unit.videoUrl} tour360Url={unit.tour360Url} title={unit.name} />
        <UnitProjectContext project={project} />
        {project.mapUrl && <ProjectLocation project={project} />}
        <UnitRelated units={otherUnits} projectSlug={slug} />
        <UnitEnquiryCTA unit={unit} projectName={project.name} />
      </DesktopOnly>
    </>
  );
}
