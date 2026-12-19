import { FileText, ArrowUpRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { resolveOwnerContext } from "@/lib/ownerContext";
import { EmptyState } from "@/components/feedback/EmptyState";
import { formatDate } from "@/lib/format";
import { getOwnerDocuments } from "@/features/ownerPortal/queries";
import type { Document } from "@/types/document";

/** Documents — a plain, real list of the owner's own visible documents; filtering/preview is deferred to a later Chapter 3 prompt. */
export async function OwnerDocumentsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const context = resolveOwnerContext(user);
  if (!context) {
    return (
      <div className="p-4 sm:p-6 lg:p-10">
        <EmptyState title="No property linked yet" description="Please contact Shopno Bilash Properties Ltd. to complete your account setup." />
      </div>
    );
  }

  const documents = await getOwnerDocuments(context.ownerType, context.ownerId);
  return <OwnerDocumentsView documents={documents} />;
}

export function OwnerDocumentsView({ documents }: { documents: Document[] }) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-10">
      <div>
        <p className="text-label text-fg-subtle uppercase">Documents</p>
        <h1 className="text-display-m text-fg mt-2">
          {documents.length} Document{documents.length === 1 ? "" : "s"}
        </h1>
        <p className="text-body-sm text-fg-muted mt-2">Files shared with your account by the office.</p>
      </div>

      {documents.length === 0 ? (
        <EmptyState title="No documents are available yet" description="Documents shared with you will appear here." />
      ) : (
        <ul className="border-border bg-surface-raised divide-border divide-y overflow-hidden rounded-2xl border shadow-sm">
          {documents.map((doc) => (
            <li key={doc.id} className="hover:bg-surface flex items-center justify-between gap-3 p-5 transition-colors">
              <div className="flex min-w-0 items-center gap-3">
                <span className="bg-accent-soft text-accent flex size-10 shrink-0 items-center justify-center rounded-full">
                  <FileText className="size-4.5" aria-hidden />
                </span>
                <div>
                  <p className="text-body text-fg wrap-break-word font-medium">{doc.name}</p>
                  <p className="text-caption text-fg-subtle mt-0.5">{doc.category} · {formatDate(new Date(doc.uploadDate))}</p>
                </div>
              </div>
              <a
                href={doc.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:bg-accent-soft inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-medium transition-colors"
                aria-label={`Open ${doc.name} in a new tab`}
              >
                Open <ArrowUpRight className="size-4" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}

    </div>
  );
}
