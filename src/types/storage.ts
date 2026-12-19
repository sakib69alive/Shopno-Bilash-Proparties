export interface FileUsage {
  /** Prisma model name the reference was found in, e.g. "galleryImage". */
  model: string;
  recordId: string;
  /** Dotted/bracketed path into that record's JSON, e.g. "gallery[2].src". */
  fieldPath: string;
  label: string;
  visibility: string;
  /** Only set for a Document sent to a specific customer/shareholder/landowner. */
  recipient?: string;
}

export interface StoredFileReport {
  relativePath: string;
  url: string;
  kind: "blob" | "disk";
  usages: FileUsage[];
  orphaned: boolean;
}
