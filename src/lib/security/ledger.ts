import "server-only";
import { createHmac } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

/**
 * The tamper-evident history. Each row carries an HMAC of its own content plus the row before it, so editing or removing
 * any row breaks every seal after it — and a new seal can't be made without the server's secret. The database also
 * refuses UPDATE and DELETE on this table (see the migration).
 */

export type Kind = "change" | "signin" | "event" | "alert";

export interface LedgerBody {
  at: string;
  kind: Kind;
  /** User id, "website" for a visitor, "system" for anything with no request behind it. */
  actor: string;
  ip?: string;
  device?: string;
  /** e.g. "update", "delete", or an audit action such as "auth.login". */
  action: string;
  model?: string;
  recordId?: string;
  before?: unknown;
  after?: unknown;
  count?: number;
  alert?: { level: 1 | 2 | 3; code: string; title: [string, string]; reason: [string, string]; done: [string, string] };
}

export interface LedgerRow extends LedgerBody {
  seq: number;
  prev: string;
  seal: string;
}

const secret = () => process.env.AUDIT_SECRET || `ledger:${process.env.AUTH_SECRET ?? ""}`;

/** Key order must not matter: Postgres stores JSON with its own ordering. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

const sealOf = (seq: number, prev: string, body: unknown) => createHmac("sha256", secret()).update(`${seq}|${prev}|${canonical(body)}`).digest("hex");
const idOf = (seq: number) => String(seq).padStart(12, "0");

let chain: Promise<unknown> = Promise.resolve();

/** Adds one row. Rows are written one at a time here; another server instance taking the same number just means trying the next. */
export function appendToLedger(base: PrismaClient, body: LedgerBody): Promise<LedgerRow | null> {
  const task = async (): Promise<LedgerRow | null> => {
    const clean = JSON.parse(JSON.stringify(body)) as LedgerBody;
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const head = await base.securityLedger.findFirst({ orderBy: { id: "desc" } });
        const last = head?.data as unknown as LedgerRow | undefined;
        const seq = (head ? Number(head.id) : 0) + 1;
        const prev = last?.seal ?? "start";
        const row: LedgerRow = { ...clean, seq, prev, seal: sealOf(seq, prev, clean) };
        await base.securityLedger.create({ data: { id: idOf(seq), data: row as object } });
        return row;
      } catch (error) {
        if ((error as { code?: string }).code !== "P2002") {
          console.error("Security history could not be written:", (error as Error).message);
          return null;
        }
      }
    }
    return null;
  };
  const run = chain.then(task, task);
  chain = run.catch(() => null);
  return run;
}

export async function recentRows(base: PrismaClient, take: number): Promise<LedgerRow[]> {
  const rows = await base.securityLedger.findMany({ orderBy: { id: "desc" }, take });
  return rows.map((r) => r.data as unknown as LedgerRow);
}

export interface Verification {
  total: number;
  /** The first row number that doesn't check out. */
  brokenAt?: number;
  /** Seal of the newest row: note it down, and a later history that no longer contains it has been cut short. */
  seal: string;
}

export async function verifyLedger(base: PrismaClient): Promise<Verification> {
  let prev = "start";
  let expected = 1;
  let cursor: string | undefined;
  for (;;) {
    const page = await base.securityLedger.findMany({ orderBy: { id: "asc" }, take: 1000, ...(cursor ? { where: { id: { gt: cursor } } } : {}) });
    if (!page.length) break;
    for (const { id, data } of page) {
      const { seq, prev: rowPrev, seal, ...body } = data as unknown as LedgerRow;
      if (id !== idOf(expected) || seq !== expected || rowPrev !== prev || seal !== sealOf(seq, rowPrev, body)) return { total: expected - 1, brokenAt: expected, seal: prev };
      prev = seal;
      expected++;
    }
    cursor = page[page.length - 1].id;
  }
  return { total: expected - 1, seal: prev };
}
