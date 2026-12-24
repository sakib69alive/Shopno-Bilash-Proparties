import "server-only";
import { leadRepository } from "@/features/crm/repository";
import type { EnquiryFacts } from "@/lib/email/digest";
import { enquiryMessage } from "@/lib/notify";

/** The newest real website enquiry, to preview the enquiry email with. */
export async function latestEnquiry(): Promise<EnquiryFacts | null> {
  const lead = (await leadRepository.list()).filter((l) => l.createdBy === "website").sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return lead ? { name: lead.name, phone: lead.phone, email: lead.email, source: lead.source, message: enquiryMessage(lead) } : null;
}
