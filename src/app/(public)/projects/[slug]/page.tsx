import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/ui/Gallery";
import { MediaExperience } from "@/components/media/MediaExperience";
import { ProjectBlueprints } from "@/components/project/ProjectBlueprints";
import { ProjectDesignStory } from "@/components/project/ProjectDesignStory";
import { ProjectEnquiryCTA } from "@/components/project/ProjectEnquiryCTA";
import { ProjectFacts } from "@/components/project/ProjectFacts";
import { ProjectShowcase } from "@/components/project/ProjectShowcase";
import { ProjectHero } from "@/components/project/ProjectHero";
import { ProjectIntroduction } from "@/components/project/ProjectIntroduction";
import { ProjectLocation } from "@/components/project/ProjectLocation";
import { ProjectStatusAndAvailability } from "@/components/project/ProjectStatusAndAvailability";
import { constructionProgress } from "@/content/construction";
import { findProjectContentBySlug } from "@/features/projectContent/repository";
import { unitContentRepository } from "@/features/unitContent/repository";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// No `generateStaticParams` — the project list is now admin-editable
// (Website CMS), so this route is fully dynamic, same as CMS Step 1
// made `/news/[slug]` dynamic for the same reason.

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await findProjectContentBySlug(slug);
  if (!project) return {};

  return {
    title: project.name,
    description: project.shortDescription,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: project.name,
      description: project.shortDescription,
      type: "website",
      images: [{ url: project.coverImage.src }],
    },
  };
}

export default async function ProjectDetailsPage({ params }: PageProps) {
  const { slug } = await params;
  const project = await findProjectContentBySlug(slug);

  if (!project) notFound();

  const allUnits = await unitContentRepository.list();
  const projectUnits = allUnits.filter((u) => u.projectSlug === project.slug);
  const hasConstructionProgress = constructionProgress.some((p) => p.projectSlug === project.slug);

  return (
    <>
      <div className="lg:hidden"><ProjectHero project={project} /></div>
      <ProjectShowcase key={project.id} project={project} units={projectUnits} />
      <div className="lg:flex lg:flex-col">
        <div>
          <ProjectIntroduction project={project} />
          <ProjectFacts project={project} />
          <MediaExperience videoUrl={project.videoUrl} tour360Url={project.tour360Url} title={project.name} />
        </div>
        <div id="building-plans" data-blueprint-project={project.id} className="scroll-mt-20 lg:order-first lg:scroll-mt-32">
          <ProjectBlueprints
            blueprints={project.blueprints}
            hidden={project.blueprintsHidden}
            hideZoom={project.blueprintZoomHidden}
            duplex={/\bduplex\b/i.test([project.buildingType, project.projectType].join(" "))}
          />
        </div>
      </div>
      <div className="lg:hidden"><ProjectDesignStory project={project} /></div>
      <ProjectLocation project={project} />
      <Gallery images={project.gallery} label="Gallery" projectLayout />
      <ProjectStatusAndAvailability
        project={project}
        units={projectUnits}
        hasConstructionProgress={hasConstructionProgress}
      />
      <ProjectEnquiryCTA project={project} hasUnits={projectUnits.length > 0} />
    </>
  );
}
