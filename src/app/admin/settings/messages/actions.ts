"use server";

import { revalidatePath } from "next/cache";
import { recordAuditEvent } from "@/features/audit/repository";
import { getCurrentUser } from "@/lib/auth";
import { takeBurst } from "@/lib/auth/rateLimiter";
import { dhakaDay, nextRun, SEND_HOURS, type EmailSettings } from "@/lib/email/digest";
import { previewEmail } from "@/lib/email/preview";
import { readDigestState, readEmailSettings, writeEmailSettings } from "@/lib/email/store";
import { CHAT_KINDS, checkWord, DEFAULTS, EMAIL_KINDS, fieldsOf, type EmailKind, type SavedWords, type WordError, type Words } from "@/lib/email/templates";
import { siteUrl } from "@/lib/emailTemplate";
import { sendMail } from "@/lib/mail";
import { digestFacts, notifyConfigured, ownerEmail } from "@/lib/notify";
import { latestEnquiry } from "./data";

export type MessageDraft = Pick<EmailSettings, "on" | "hour" | "weekday" | "mutes" | "words">;

async function requireOwner() {
  const user = await getCurrentUser();
  if (user?.role !== "super_admin") throw new Error("Forbidden");
  return user;
}

/** Keeps only known messages and fields that differ from the default, and refuses wording that would send a broken message. */
function cleanWords(input: unknown): { words: SavedWords; error?: WordError } {
  const words: SavedWords = {};
  for (const kind of [...EMAIL_KINDS, ...CHAT_KINDS]) {
    const given = (input as SavedWords | undefined)?.[kind];
    for (const field of fieldsOf(kind)) {
      const value = given?.[field];
      if (typeof value !== "string") continue;
      const text = value.replace(/\r\n/g, "\n").trim();
      const error = checkWord(kind, field, text);
      if (error) return { words, error };
      if (text !== (DEFAULTS[kind] as Words)[field]) words[kind] = { ...words[kind], [field]: text };
    }
  }
  return { words };
}

export async function saveMessagesAction(draft: MessageDraft): Promise<{ ok: boolean; error?: WordError }> {
  const user = await requireOwner();
  const { words, error } = cleanWords(draft?.words);
  if (error) return { ok: false, error };
  const current = await readEmailSettings();
  const today = dhakaDay(new Date());
  const mutes = Object.fromEntries(
    Object.entries(draft.mutes ?? {})
      .filter(([id, until]) => id.length <= 100 && /^\d{4}-\d{2}-\d{2}$/.test(String(until)) && until >= today)
      .slice(0, 500),
  );
  await writeEmailSettings({
    id: current.id,
    on: { daily: draft.on?.daily === true, weekly: draft.on?.weekly === true, enquiry: draft.on?.enquiry === true },
    hour: SEND_HOURS.includes(draft.hour) ? draft.hour : current.hour,
    weekday: Number.isInteger(draft.weekday) && draft.weekday >= 0 && draft.weekday <= 6 ? draft.weekday : current.weekday,
    mutes,
    words,
    updatedAt: new Date().toISOString(),
    updatedBy: user.id,
  });
  await recordAuditEvent({ actorUserId: user.id, action: "settings.messages.update", entityType: "CompanySettings", entityId: current.id });
  revalidatePath("/admin/settings/messages");
  return { ok: true };
}

/** Sends the message being edited, saved or not, to the owner's own address. The morning email's memory is not touched. */
export async function sendTestAction(kind: EmailKind, input: SavedWords): Promise<{ result: "sent" | "failed" | "off" | "wait"; error?: WordError }> {
  await requireOwner();
  if (!EMAIL_KINDS.includes(kind)) return { result: "failed" };
  if (!notifyConfigured()) return { result: "off" };
  const { words, error } = cleanWords(input);
  if (error) return { result: "failed", error };
  if (!(await takeBurst("mail:test", 10, 3_600_000))) return { result: "wait" };
  const [saved, state] = await Promise.all([readEmailSettings(), readDigestState()]);
  const settings = { ...saved, words };
  const facts = await digestFacts(nextRun(settings, state, new Date()));
  if (!facts) return { result: "failed" };
  const { subject, content } = previewEmail(kind, facts, state, settings, await latestEnquiry(), siteUrl());
  return { result: (await sendMail(ownerEmail(), `[Test] ${subject}`, content)) ? "sent" : "failed" };
}
