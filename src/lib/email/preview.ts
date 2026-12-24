import { dhakaDay, planDigest, writeDigest, writeEnquiry, type DigestFacts, type DigestState, type EmailSettings, type EnquiryFacts, type LateClient } from "./digest";
import { chatMessage, toneFor, type ChatKind, type EmailKind } from "./templates";

/**
 * What the Admin sees while editing, and what "send me a test" sends. It uses the real records whenever there are any
 * that fit, and a made-up client (always marked as an example) when there are none.
 */

const SAMPLE_CLIENT: LateClient = { customerId: "sample", name: "নমুনা গ্রাহক", phone: undefined, overdue: 50_000, remaining: 450_000, daysLate: 8, lateIds: ["sample"], unitLabels: ["A-502"], next: { dueDate: "2027-01-10", amount: 50_000 } };
const SAMPLE_ENQUIRY: EnquiryFacts = { name: "নমুনা visitor", phone: "01XXXXXXXXX", source: "Website – Property", message: "আমি একটি ফ্ল্যাট সম্পর্কে জানতে চাই। দাম আর size জানালে ভালো হয়।" };

export function previewEmail(kind: EmailKind, facts: DigestFacts, state: DigestState, settings: EmailSettings, enquiry: EnquiryFacts | null, site: string) {
  if (kind === "enquiry") return { ...writeEnquiry(enquiry ?? SAMPLE_ENQUIRY, settings, site), sample: !enquiry };
  // Shown as if this email were due, whatever the weekday and the on/off switches say.
  const weekday = new Date(`${dhakaDay(new Date(facts.now))}T00:00:00Z`).getUTCDay();
  const due: EmailSettings = { ...settings, weekday, on: { ...settings.on, daily: true, weekly: kind === "weekly" } };
  const plan = planDigest(facts, state, due);
  if (plan.kind === kind) return { ...writeDigest(kind, plan, facts, due, site), sample: false };
  const example: DigestFacts = { ...facts, late: [SAMPLE_CLIENT], overdue: SAMPLE_CLIENT.overdue };
  return { ...writeDigest(kind, planDigest(example, { clients: {}, leads: [] }, due), example, due, site), sample: true };
}

const SAMPLE_DAYS: Record<ChatKind, number> = { upcoming: 0, gentle: 3, reminder: 12, firm: 45 };

export function previewChat(kind: ChatKind, facts: DigestFacts, settings: EmailSettings) {
  const real = facts.late.find((c) => toneFor(c.daysLate) === kind);
  const client = real ?? { ...SAMPLE_CLIENT, daysLate: SAMPLE_DAYS[kind], overdue: kind === "upcoming" ? 0 : SAMPLE_CLIENT.overdue };
  return { text: chatMessage(client, settings.words), name: client.name, sample: !real };
}
