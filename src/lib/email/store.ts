import "server-only";
import { basePrisma } from "@/lib/db";
import { createPrismaRepository } from "@/lib/prismaRepository";
import { DEFAULT_SETTINGS, EMPTY_STATE, type DigestState, type EmailSettings } from "./digest";

/** The email settings are a second row of the company settings table, so they are backed up and every change is in the sealed history. */
const settingsRows = createPrismaRepository<EmailSettings>("companySettings");

export async function readEmailSettings(): Promise<EmailSettings> {
  const saved = await settingsRows.findById(DEFAULT_SETTINGS.id);
  return { ...DEFAULT_SETTINGS, ...saved, on: { ...DEFAULT_SETTINGS.on, ...saved?.on } };
}

export async function writeEmailSettings(next: EmailSettings): Promise<void> {
  if (!(await settingsRows.update(DEFAULT_SETTINGS.id, next))) await settingsRows.create(next);
}

/** What has already been told is only a marker, not a business record, so it sits with the other counters. */
const STATE_KEY = "mail:digest-state";

export async function readDigestState(): Promise<DigestState> {
  const row = await basePrisma.rateLimitAttempt.findUnique({ where: { id: STATE_KEY } });
  return { ...EMPTY_STATE, ...(row?.data as Partial<DigestState> | undefined) };
}

export async function writeDigestState(state: DigestState): Promise<void> {
  const data = state as unknown as object;
  await basePrisma.rateLimitAttempt.upsert({ where: { id: STATE_KEY }, create: { id: STATE_KEY, data }, update: { data } });
}
