import "server-only";
import { prisma } from "@/lib/db";
import { listAllStoredFiles } from "@/lib/uploadStore";
import { listBackupModelNames } from "@/lib/backup";
import { resolveDocumentOwner } from "@/features/documents/resolveOwner";
import type { DocumentOwnerType } from "@/types/document";
import type { DataVisibility } from "@/types/common";
import type { FileUsage, StoredFileReport } from "@/types/storage";

interface RawHit {
  model: string;
  recordId: string;
  fieldPath: string;
  record: Record<string, unknown>;
}

/** A file reference always starts with one of these two prefixes — see `saveUploadedFile`/`deleteUploadedFile` in `src/lib/fileStorage.ts`. */
function relativePathFromUrl(value: string): string | null {
  if (value.startsWith("/api/uploads/")) return value.slice("/api/uploads/".length);
  if (value.startsWith("/uploads/")) return value.slice("/uploads/".length);
  return null;
}

/** Walks an arbitrary JSON value looking for upload-URL strings, recording the dotted path to each one. */
function walkForUploadUrls(value: unknown, path: string, onHit: (url: string, fieldPath: string) => void): void {
  if (typeof value === "string") {
    if (relativePathFromUrl(value)) onHit(value, path);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkForUploadUrls(item, `${path}[${i}]`, onHit));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      walkForUploadUrls(child, path ? `${path}.${key}` : key, onHit);
    }
  }
}

/** `"gallery[2].src"` → `"gallery[].src"` — so one label can match a field regardless of which array index held it. */
function normalizePath(fieldPath: string): string {
  return fieldPath.replace(/\[\d+\]/g, "[]");
}

/**
 * What each known model/field combination means for an admin looking at a
 * file: a plain-English label and where it ends up being shown. Anything
 * not listed here (a field this sweep hasn't been taught about yet, or a
 * genuinely new one added later) falls back to a readable guess built from
 * the model and field names, flagged so it's visibly "needs review" rather
 * than silently wrong.
 */
const FIELD_LABELS: Record<string, { label: string; visibility: string }> = {
  "galleryImage:image.src": { label: "Gallery photo", visibility: "Public website — Gallery page" },
  "founderProfile:photo": { label: "Founder portrait", visibility: "Public website — Founder page" },
  "founderProfile:gallery[].src": { label: "Founder profile photo", visibility: "Public website — Founder page" },
  "companySettings:logo": { label: "Company logo", visibility: "Everywhere — public site, admin, portal, login" },
  "teamMember:photo": { label: "Team member photo", visibility: "Public website — Founder page (Team & Partners)" },
  "project:media.coverImage": { label: "Project cover photo (internal record)", visibility: "Admin-only" },
  "project:media.gallery[]": { label: "Project gallery photo (internal record)", visibility: "Admin-only" },
  "project:unitTypes[].image": { label: "Flat-type blueprint", visibility: "Admin + Owner Portal — blueprint viewer" },
  "project:floorPlans[].image": { label: "Floor blueprint", visibility: "Admin + Owner Portal — blueprint viewer" },
  "building:coverImage": { label: "Building cover photo (internal record)", visibility: "Admin-only" },
  "building:gallery[]": { label: "Building gallery photo (internal record)", visibility: "Admin-only" },
  "unit:layoutImage": { label: "Flat blueprint", visibility: "Admin + Owner Portal — the client's own flat" },
  "unit:galleryImages[]": { label: "Flat gallery photo", visibility: "Admin + Owner Portal — the client's own flat" },
  "constructionTask:photoUrls[]": { label: "Construction progress photo", visibility: "Admin + Owner Portal — construction updates" },
  "notification:imageUrl": { label: "Notification image", visibility: "Admin + Owner Portal — a sent notification" },
  "projectContent:coverImage.src": { label: "Project page hero image", visibility: "Public website — Project page" },
  "projectContent:gallery[].src": { label: "Project page gallery photo", visibility: "Public website — Project page" },
  "projectContent:blueprints[].image.src": { label: "Project page blueprint", visibility: "Public website — Project page" },
  "unitContent:coverImage.src": { label: "Unit/property page hero image", visibility: "Public website — Unit/Property page" },
  "unitContent:gallery[].src": { label: "Unit/property page gallery photo", visibility: "Public website — Unit/Property page" },
  "unitContent:floorPlan.src": { label: "Unit/property page floor plan", visibility: "Public website — Unit/Property page" },
};

function humanize(text: string): string {
  return text
    .replace(/\[\]/g, "")
    .replace(/[._]/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

const VISIBILITY_LABEL: Record<DataVisibility, string> = {
  public: "Public",
  private: "Private — owner portal only",
  internal: "Admin-only (internal)",
  restricted: "Restricted (admin-only, limited)",
};

const DOCUMENT_RECIPIENT_TYPES: DocumentOwnerType[] = ["customer", "shareholder", "landowner"];

/**
 * Turns the raw (model, record, fieldPath) hits found by `walkForUploadUrls`
 * into the labels an admin can actually read. A `Document` gets special
 * treatment — its `visibility` field and `ownerType`/`ownerId` already say
 * exactly who can see it and who it was sent to, so that's read directly
 * instead of guessing from the field name like every other model.
 */
async function annotateHits(hits: RawHit[]): Promise<FileUsage[]> {
  const ownerCache = new Map<string, string>();
  const usages: FileUsage[] = [];

  for (const hit of hits) {
    if (hit.model === "document") {
      const ownerType = hit.record.ownerType as DocumentOwnerType | undefined;
      const ownerId = hit.record.ownerId as string | undefined;
      const visibility = hit.record.visibility as DataVisibility | undefined;
      const name = typeof hit.record.name === "string" ? hit.record.name : "Document";

      let recipient: string | undefined;
      if (ownerType && ownerId) {
        const cacheKey = `${ownerType}:${ownerId}`;
        let resolvedLabel = ownerCache.get(cacheKey);
        if (resolvedLabel === undefined) {
          resolvedLabel = (await resolveDocumentOwner(ownerType, ownerId)).label;
          ownerCache.set(cacheKey, resolvedLabel);
        }
        if (DOCUMENT_RECIPIENT_TYPES.includes(ownerType)) recipient = resolvedLabel;
      }

      usages.push({
        model: hit.model,
        recordId: hit.recordId,
        fieldPath: hit.fieldPath,
        label: `Document: ${name}`,
        visibility: visibility ? VISIBILITY_LABEL[visibility] : "Unknown",
        recipient,
      });
      continue;
    }

    const normalized = normalizePath(hit.fieldPath);
    const known = FIELD_LABELS[`${hit.model}:${normalized}`];
    usages.push({
      model: hit.model,
      recordId: hit.recordId,
      fieldPath: hit.fieldPath,
      label: known?.label ?? `${humanize(hit.model)} — ${humanize(hit.fieldPath)} (not yet catalogued)`,
      visibility: known?.visibility ?? "Unknown — review manually",
    });
  }

  return usages;
}

/**
 * The reverse-lookup this app has never had: every file `listAllStoredFiles`
 * (`src/lib/uploadStore.ts`) knows about, cross-referenced against every
 * JSON-backed Prisma model (`listBackupModelNames`, the same reflection
 * `buildBackupZip` already uses) to find which record(s), if any, still
 * point at it. A file nothing points at is flagged `orphaned` — safe to
 * clean up later, which today nobody can tell just by looking at the store.
 */
export async function buildStorageReport(): Promise<StoredFileReport[]> {
  const files = await listAllStoredFiles();
  const usagesByPath = new Map<string, RawHit[]>();

  const modelNames = listBackupModelNames();
  for (const modelName of modelNames) {
    const delegate = (prisma as unknown as Record<string, { findMany: () => Promise<{ id: string; data?: unknown }[]> }>)[modelName];
    const rows = await delegate.findMany();
    for (const row of rows) {
      if (row.data === undefined) continue; // Not a JSON-shaped model (e.g. Credential) — nothing to walk.
      walkForUploadUrls(row.data, "", (url, fieldPath) => {
        const relativePath = relativePathFromUrl(url);
        if (!relativePath) return;
        const hit: RawHit = { model: modelName, recordId: row.id, fieldPath, record: row.data as Record<string, unknown> };
        const list = usagesByPath.get(relativePath);
        if (list) list.push(hit);
        else usagesByPath.set(relativePath, [hit]);
      });
    }
  }

  const reports: StoredFileReport[] = [];
  for (const { relativePath, kind } of files) {
    const hits = usagesByPath.get(relativePath) ?? [];
    const usages = await annotateHits(hits);
    reports.push({ relativePath, url: `/api/uploads/${relativePath}`, kind, usages, orphaned: usages.length === 0 });
  }

  return reports;
}
