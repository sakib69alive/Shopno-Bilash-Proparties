import type { Metadata } from "next";
import { HomeLanding } from "@/components/home/HomeLanding";
import { projectContentRepository } from "@/features/projectContent/repository";
import { getHomeFeaturedProjects } from "@/features/projectContent/homeFeatured";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/", images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Shopno Bilash Properties" }], },
};

export default async function Home() {
  const [projects, settings] = await Promise.all([
    projectContentRepository.list(),
    companySettingsRepository.findById(COMPANY_SETTINGS_ID),
  ]);
  const featuredProjects = getHomeFeaturedProjects(projects, settings?.homeFeaturedProjectIds);
  const companyName = settings?.displayName || "Shopno Bilash Properties";

  const slider = { autoplay: settings?.homeSliderAutoplay ?? true, seconds: settings?.homeSliderSeconds ?? 5 };

  return <HomeLanding projects={projects} featuredProjects={featuredProjects} companyName={companyName} slider={slider} />;
}
