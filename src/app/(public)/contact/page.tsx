import type { Metadata } from "next";
import { ContactM } from "@/components/mobile/ContactM";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import { projectContentRepository } from "@/features/projectContent/repository";

export const metadata: Metadata = {
  title: "Enquire",
  description:
    "Start a conversation with Shopno Bilash Properties — about a property, a project, construction, a landowner partnership, or an investment opportunity.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Enquire | Shopno Bilash Properties",
    description:
      "Start a conversation with Shopno Bilash Properties — about a property, a project, construction, a landowner partnership, or an investment opportunity.",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Shopno Bilash Properties" }],
  },
};

interface PageProps {
  searchParams: Promise<{ project?: string; unit?: string; type?: string }>;
}

export default async function ContactPage({ searchParams }: PageProps) {
  const [params, projects, settings] = await Promise.all([
    searchParams, projectContentRepository.list(), companySettingsRepository.findById(COMPANY_SETTINGS_ID),
  ]);

  const context = { projectName: params.project, unitName: params.unit, enquiryType: params.type };
  const projectOptions = projects.map((p) => ({ name: p.name, projectType: p.projectType }));

  return (
    <ContactM
      key={JSON.stringify(context)}
      context={context}
      projects={projectOptions}
      hours={settings?.hours}
      address={settings?.address}
      email={settings?.email}
    />
  );
}
