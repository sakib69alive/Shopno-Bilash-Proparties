"use client";

import { AdminText } from "@/components/admin/AdminLanguage";
import { useMemo, useState } from "react";
import { AlertTriangle, ExternalLink, Search } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import type { StoredFileReport } from "@/types/storage";
import { cn } from "@/lib/utils";

export interface StorageExplorerProps {
  files: StoredFileReport[];
}

function fileName(relativePath: string): string {
  const base = relativePath.split("/").pop() ?? relativePath;
  // Stored as "<uuid>-<original name>" — show just the original name an admin would recognize.
  return base.replace(/^[0-9a-f-]{36}-/i, "");
}

type FilterValue = "all" | "orphaned";

/**
 * Every file ever uploaded (`listAllStoredFiles` across both storage
 * backends — Netlify Blobs and local disk), each cross-referenced against
 * the real records that still point at it. A file with no usages is flagged
 * so it's safe to consider for cleanup — today the only way to know that is
 * to search every table by hand.
 */
export function StorageExplorer({ files }: StorageExplorerProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterValue>("all");

  const orphanedCount = useMemo(() => files.filter((f) => f.orphaned).length, [files]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return files
      .filter((f) => filter !== "orphaned" || f.orphaned)
      .filter((f) => !query || fileName(f.relativePath).toLowerCase().includes(query) || f.usages.some((u) => u.label.toLowerCase().includes(query)))
      .sort((a, b) => Number(b.orphaned) - Number(a.orphaned));
  }, [files, search, filter]);

  const columns: DataTableColumn<StoredFileReport>[] = [
    {
      key: "file",
      header: "File",
      render: (f) => (
        <a href={f.url} target="_blank" rel="noopener" className="text-fg hover:text-accent inline-flex items-center gap-1.5 transition-colors">
          <span className="max-w-[18rem] truncate">{fileName(f.relativePath)}</span>
          <ExternalLink aria-hidden className="size-3.5 shrink-0 opacity-60" />
        </a>
      ),
    },
    {
      key: "usages",
      header: "Where it's used",
      render: (f) =>
        f.usages.length === 0 ? (
          <span className="text-fg-subtle italic"><AdminText>{"Not used anywhere"}</AdminText></span>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {f.usages.map((u, i) => (
              <li key={i} className="text-body-sm">
                <span className="text-fg">{u.label}</span>
                <span className="text-fg-subtle"> · {u.visibility}</span>
                {u.recipient && <span className="text-accent"> · Sent to {u.recipient}</span>}
              </li>
            ))}
          </ul>
        ),
    },
    {
      key: "status",
      header: "",
      render: (f) =>
        f.orphaned ? (
          <span className="bg-warning-soft text-warning inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap">
            <AlertTriangle aria-hidden className="size-3.5" />
            <AdminText>{"Orphaned"}</AdminText>
          </span>
        ) : (
          <span className="bg-success-soft text-success inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap">
            <AdminText>{"In use"}</AdminText>
          </span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search aria-hidden className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by file name or usage"
            aria-label="Search uploaded files"
            className="text-body-sm h-10 w-full rounded-md border border-border-strong bg-surface-raised pl-9 pr-3 text-fg outline-none transition-colors focus:border-accent focus:ring-2 focus:ring-accent-soft"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === "all" ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface-raised text-fg-muted hover:bg-surface",
            )}
          >
            <AdminText values={{ count: files.length }}>{"All ({count})"}</AdminText>
          </button>
          <button
            type="button"
            onClick={() => setFilter("orphaned")}
            aria-pressed={filter === "orphaned"}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === "orphaned" ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface-raised text-fg-muted hover:bg-surface",
            )}
          >
            <AdminText values={{ count: orphanedCount }}>{"Orphaned only ({count})"}</AdminText>
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        getRowId={(f) => f.relativePath}
        emptyTitle="No files match"
        emptyDescription="Try a different search or filter."
      />
    </div>
  );
}
