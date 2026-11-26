import type { Metadata } from "next";
import { HomeLanding } from "@/components/home/HomeLanding";
import { DesktopOnly } from "@/components/mobile/DesktopOnly";
import { HomeM } from "@/components/mobile/HomeM";
import { projectContentRepository } from "@/features/projectContent/repository";
import { getHomeFeaturedProjects } from "@/features/projectContent/homeFeatured";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import { getPropertyListingsAsync } from "@/lib/propertiesAsync";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/", images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Shopno Bilash Properties" }], },
};

export default async function Home() {
  const [projects, listings, settings] = await Promise.all([
    projectContentRepository.list(),
    getPropertyListingsAsync(),
    companySettingsRepository.findById(COMPANY_SETTINGS_ID),
  ]);
  const featuredProjects = getHomeFeaturedProjects(projects, settings?.homeFeaturedProjectIds);
  const companyName = settings?.displayName || "Shopno Bilash Properties";

  return (
    <>
      {/* Phone: the home page exactly as it was designed. */}
      <HomeM projects={projects} featuredProjects={featuredProjects} listings={listings} companyName={companyName} />
      {/* Desktop: the same content and options, in the new layout. */}
      <DesktopOnly>
        <HomeLanding featuredProjects={featuredProjects} />
      </DesktopOnly>
    </>
  );
}
