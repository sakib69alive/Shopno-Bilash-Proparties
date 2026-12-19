"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { recordAuditEvent } from "@/features/audit/repository";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";
import { saveUploadedFile } from "@/lib/fileStorage";
import { sanitizeSiteEdits, type SiteEdits } from "@/lib/siteEdits";

async function requireContentUpdate() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Not authenticated");
  if (!hasPermission(user.role, "content.update")) throw new Error("Forbidden");
  return user;
}

/** Visual editor → "Save and publish": stores every text, photo and colour change; the public site shows them straight away. */
export async function saveSiteEdits(edits: SiteEdits): Promise<{ ok?: true; error?: string; saved?: SiteEdits }> {
  const user = await requireContentUpdate();
  const clean = sanitizeSiteEdits(edits);
  const existing = await companySettingsRepository.findById(COMPANY_SETTINGS_ID);
  if (!existing) return { error: "Company settings are missing — open Settings once, then try again." };

  await companySettingsRepository.update(COMPANY_SETTINGS_ID, { siteEdits: clean });
  await recordAuditEvent({
    actorUserId: user.id,
    action: "content.siteEdits",
    entityType: "CompanySettings",
    entityId: COMPANY_SETTINGS_ID,
    newValue: { text: Object.keys(clean.text).length, images: Object.keys(clean.images).length, theme: Object.keys(clean.theme).length },
  });
  revalidatePath("/", "layout");
  return { ok: true, saved: clean };
}

/** Visual editor → pick a replacement photo: stored like every other upload, and the new address is handed back for the preview. */
export async function uploadSiteImage(formData: FormData): Promise<{ url?: string; error?: string }> {
  await requireContentUpdate();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photo first." };
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { error: "Use a JPG, PNG or WebP photo." };
  try {
    const saved = await saveUploadedFile(file, "site");
    return { url: saved.url };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't save that photo." };
  }
}
