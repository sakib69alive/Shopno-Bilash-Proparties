import { bdWhatsAppNumber } from "@/lib/contactLinks";
import type { EmailBlock, EmailContent } from "@/lib/emailTemplate";
import { chatMessage, fill, taka, wordOf, type ChatFacts, type EmailKind, type SavedWords } from "./templates";

/**
 * Decides whether the morning email has anything new to say, and writes it. The same old debt every day buries real news,
 * so a client is mentioned only when something changed: newly late, one more installment late, or a new milestone passed.
 * Pure: the server and the live preview run the same code, and time comes in from outside.
 */

const DAY = 86_400_000;
/** The timer runs between these Dhaka hours; the later ones are there to try again after a failure. */
export const SEND_HOURS = [7, 8, 9, 10, 11];
export const LAST_TRY_HOUR = 13;
export const LEAD_WAIT_DAYS = 2;

export interface EmailSettings {
  id: string;
  on: Record<EmailKind, boolean>;
  /** Dhaka time, on the hour. */
  hour: number;
  /** 0 Sunday … 6 Saturday. */
  weekday: number;
  /** Client id → last day (YYYY-MM-DD) to stay quiet about them. */
  mutes: Record<string, string>;
  words: SavedWords;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_SETTINGS: EmailSettings = { id: "email", on: { daily: true, weekly: true, enquiry: true }, hour: 9, weekday: 6, mutes: {}, words: {} };

/** What earlier emails already said. */
export interface DigestState {
  /** The Dhaka day that is finished with, whether an email went or there was nothing to say. */
  lastDay?: string;
  /** Enquiries and alerts up to here have been covered. */
  since?: string;
  clients: Record<string, { ids: string[]; step: number }>;
  leads: string[];
}
export const EMPTY_STATE: DigestState = { clients: {}, leads: [] };

export interface LateClient extends ChatFacts {
  customerId: string;
  phone?: string;
  /** The installments that are overdue right now. */
  lateIds: string[];
}
export interface LeadFact {
  id: string;
  name: string;
  phone: string;
  source: string;
  createdAt: string;
  waiting: boolean;
  fromWebsite: boolean;
}
export interface AlertFact {
  at: string;
  level: number;
  title: string;
  reason: string;
}
export interface DigestFacts {
  now: string;
  late: LateClient[];
  overdue: number;
  dueSoon: number;
  leads: LeadFact[];
  alerts: AlertFact[];
}

export const dhakaDay = (date: Date) => new Date(date.getTime() + 6 * 3_600_000).toISOString().slice(0, 10);
export const dhakaHour = (date: Date) => new Date(date.getTime() + 6 * 3_600_000).getUTCHours();
const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

/** 7, 15 and 30 days, then every 30 more. */
export const milestone = (days: number) => (days < 7 ? 0 : days < 15 ? 7 : days < 30 ? 15 : Math.floor(days / 30) * 30);

export const isMuted = (settings: EmailSettings, customerId: string, day: string) => (settings.mutes[customerId] ?? "") >= day;

/** When the next email would be considered, after `now`. */
export function nextRun(settings: EmailSettings, state: DigestState, now: Date): Date {
  const today = dhakaDay(now);
  const at = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + (settings.hour - 6) * 3_600_000);
  if (state.lastDay !== today && dhakaHour(now) <= LAST_TRY_HOUR) return at(today) > now ? at(today) : now;
  return at(dhakaDay(new Date(now.getTime() + DAY)));
}

export type ClientNews = { client: LateClient; why: "new" | "another" | "milestone" };

export interface DigestPlan {
  kind: "daily" | "weekly" | null;
  clients: ClientNews[];
  /** Late as before, with nothing new to say. */
  unchanged: LateClient[];
  muted: LateClient[];
  freshLeads: LeadFact[];
  waitingLeads: LeadFact[];
  alerts: AlertFact[];
  /** What to remember once this has been sent (or once it is clear there is nothing to send). */
  after: DigestState;
}

export function planDigest(facts: DigestFacts, state: DigestState, settings: EmailSettings): DigestPlan {
  const now = new Date(facts.now);
  const day = dhakaDay(now);
  const weekly = settings.on.weekly && weekdayOf(day) === settings.weekday;
  const since = weekly ? new Date(now.getTime() - 7 * DAY).toISOString() : (state.since ?? new Date(now.getTime() - DAY).toISOString());

  const clients: ClientNews[] = [];
  const unchanged: LateClient[] = [];
  const muted: LateClient[] = [];
  // A client who paid up drops out here, so being late again later counts as new.
  const remembered: DigestState["clients"] = {};
  for (const client of facts.late) {
    const before = state.clients[client.customerId];
    if (isMuted(settings, client.customerId, day)) {
      muted.push(client);
      // Kept as it was: whatever happened meanwhile is told once the quiet days are over.
      if (before) remembered[client.customerId] = before;
      continue;
    }
    const step = milestone(client.daysLate);
    const why = !before ? "new" : client.lateIds.some((id) => !before.ids.includes(id)) ? "another" : step > before.step ? "milestone" : null;
    if (why) clients.push({ client, why });
    else unchanged.push(client);
    remembered[client.customerId] = { ids: client.lateIds, step };
  }
  clients.sort((a, b) => b.client.daysLate - a.client.daysLate || b.client.overdue - a.client.overdue);

  const waitedSince = new Date(now.getTime() - LEAD_WAIT_DAYS * DAY).toISOString();
  const allWaiting = facts.leads.filter((l) => l.waiting && l.createdAt <= waitedSince);
  const waitingLeads = weekly ? allWaiting : allWaiting.filter((l) => !state.leads.includes(l.id));
  const freshLeads = facts.leads.filter((l) => l.fromWebsite && l.createdAt > since);
  const alerts = facts.alerts.filter((a) => a.level >= 2 && a.at > since);

  const news = clients.length + waitingLeads.length + freshLeads.length + alerts.length;
  const anything = news + facts.late.length > 0 || facts.dueSoon > 0;
  const kind = weekly ? (anything ? "weekly" : null) : settings.on.daily && news ? "daily" : null;
  return { kind, clients, unchanged, muted, freshLeads, waitingLeads, alerts, after: { lastDay: day, since: facts.now, clients: remembered, leads: allWaiting.map((l) => l.id) } };
}

const days = (c: LateClient) => `${Math.max(1, c.daysLate)} দিন`;
const possessive = (name: string) => `${name}-এর`;

/** The most important piece of news in a few words, for the subject line. */
export function headline(plan: DigestPlan): string {
  const count = plan.clients.length + plan.freshLeads.length + plan.waitingLeads.length + plan.alerts.length;
  const first = plan.clients[0];
  const text = first
    ? first.why === "another"
      ? `${possessive(first.client.name)} আরও একটি কিস্তি দেরি, মোট ${taka(first.client.overdue)}`
      : `${possessive(first.client.name)} কিস্তি ${days(first.client)} দেরি, ${taka(first.client.overdue)}`
    : plan.freshLeads[0]
      ? `নতুন enquiry: ${plan.freshLeads[0].name}`
      : plan.waitingLeads[0]
        ? `${possessive(plan.waitingLeads[0].name)} enquiry-র উত্তর বাকি`
        : plan.alerts[0]
          ? `নিরাপত্তা: ${plan.alerts[0].title}`
          : "নতুন কিছু নেই";
  return count > 1 ? `${text} (আরও ${count - 1}টি খবর)` : text;
}

const WHY = {
  // The very first email also lists debts that are already old.
  new: (c: LateClient) => (c.daysLate < 7 ? `নতুন দেরি, ${days(c)}` : `${days(c)} দেরি`),
  another: (c: LateClient) => `আরও একটি কিস্তি দেরি, সবচেয়ে পুরনোটি ${days(c)}`,
  milestone: (c: LateClient) => `${milestone(c.daysLate)} দিন পার হয়েছে, এখন ${days(c)}`,
};

function clientItems(rows: { client: LateClient; note: string }[], settings: EmailSettings, most: number): EmailBlock[] {
  const blocks: EmailBlock[] = [
    {
      items: rows.slice(0, most).map(({ client, note }) => {
        const number = bdWhatsAppNumber(client.phone);
        return {
          title: client.name,
          detail: [client.unitLabels.length ? `ফ্ল্যাট ${client.unitLabels.join(", ")}` : "", note, client.phone].filter(Boolean).join(" · "),
          value: taka(client.overdue),
          link: number ? { label: "WhatsApp-এ reminder", href: `https://wa.me/${number}?text=${encodeURIComponent(chatMessage(client, settings.words))}` } : undefined,
        };
      }),
    },
  ];
  if (rows.length > most) blocks.push({ note: `আরও ${rows.length - most} জন আছেন, Admin-এ পুরো তালিকা দেখুন।` });
  return blocks;
}

const source = (lead: LeadFact) => lead.source.replace(/^Website – /, "");
const sumLate = (rows: LateClient[]) => rows.reduce((total, c) => total + c.overdue, 0);

/** Fills the Admin's words around blocks the system writes, so no figure is ever typed by hand. */
function wrap(kind: EmailKind, kicker: string, values: Record<string, string>, settings: EmailSettings, rest: Pick<EmailContent, "blocks" | "buttons">) {
  const word = (field: "subject" | "title" | "intro" | "closing") => fill(wordOf(kind, field, settings.words), values);
  return { subject: word("subject"), content: { kicker, title: word("title"), intro: word("intro") || undefined, closing: word("closing") || undefined, ...rest } satisfies EmailContent };
}

export function writeDigest(kind: "daily" | "weekly", plan: DigestPlan, facts: DigestFacts, settings: EmailSettings, site: string) {
  const buttons = [{ label: "বকেয়ার তালিকা", href: `${site}/admin/sales/installments` }, { label: "Dashboard খুলুন", href: `${site}/admin` }];
  const leadBlocks = (heading: string, leads: LeadFact[]): EmailBlock[] =>
    leads.length
      ? [
          { heading: `${heading} (${leads.length}টি)` },
          { items: leads.slice(0, 10).map((l) => ({ title: l.name, detail: `${l.phone} · ${source(l)}` })) },
          ...(leads.length > 10 ? [{ note: `আরও ${leads.length - 10}টি আছে।` }] : []),
        ]
      : [];
  const alertBlocks: EmailBlock[] = plan.alerts.length
    ? [
        { heading: `নিরাপত্তা সতর্কবার্তা (${plan.alerts.length}টি)` },
        { items: plan.alerts.slice(0, 8).map((a) => ({ title: a.title, detail: a.reason })) },
        ...(plan.alerts.length > 8 ? [{ note: `আরও ${plan.alerts.length - 8}টি আছে।` }] : []),
      ]
    : [];

  if (kind === "daily") {
    const old = [...plan.unchanged, ...plan.muted];
    const blocks: EmailBlock[] = [
      ...(plan.clients.length ? [{ heading: `কিস্তির খবর (${plan.clients.length} জন)` }, ...clientItems(plan.clients.map((n) => ({ client: n.client, note: WHY[n.why](n.client) })), settings, 15)] : []),
      ...leadBlocks("নতুন enquiry", plan.freshLeads),
      ...leadBlocks(`${LEAD_WAIT_DAYS} দিনের বেশি উত্তর বাকি`, plan.waitingLeads),
      ...alertBlocks,
      ...(old.length ? [{ heading: "আগের মতোই" }, { note: `আরও ${old.length} জনের বকেয়া আছে, মোট ${taka(sumLate(old))}। নতুন কিছু হয়নি।` }] : []),
    ];
    const count = plan.clients.length + plan.freshLeads.length + plan.waitingLeads.length + plan.alerts.length;
    return wrap("daily", "সকালের খবর", { খবর: headline(plan), "নতুন সংখ্যা": String(count), "মোট বকেয়া": taka(facts.overdue) }, settings, { blocks, buttons });
  }

  const day = dhakaDay(new Date(facts.now));
  const late = [...facts.late].sort((a, b) => b.overdue - a.overdue);
  const blocks: EmailBlock[] = [
    { stats: [["মোট বকেয়া", taka(facts.overdue)], ["৭ দিনের মধ্যে দেওয়ার কথা", taka(facts.dueSoon)], ["৭ দিনে নতুন enquiry", String(plan.freshLeads.length)]] },
    { heading: `যাদের কিস্তি বকেয়া (${late.length} জন)` },
    ...(late.length
      ? clientItems(late.map((client) => ({ client, note: `${days(client)} দেরি${isMuted(settings, client.customerId, day) ? ", চুপ রাখা আছে" : ""}` })), settings, 40)
      : [{ note: "কারও বকেয়া নেই।" }]),
    ...leadBlocks("উত্তরের অপেক্ষায় enquiry", plan.waitingLeads),
    ...alertBlocks,
  ];
  return wrap("weekly", "সাপ্তাহিক হিসাব", { কতজন: String(late.length), "মোট বকেয়া": taka(facts.overdue), "নতুন enquiry": String(plan.freshLeads.length) }, settings, { blocks, buttons });
}

export interface EnquiryFacts {
  name: string;
  phone: string;
  email?: string;
  source: string;
  message: string;
}

export function writeEnquiry(lead: EnquiryFacts, settings: EmailSettings, site: string) {
  const kindOf = lead.source.replace(/^Website – /, "");
  const number = bdWhatsAppNumber(lead.phone);
  const dial = lead.phone.replace(/[^\d+]/g, "");
  const rows: [string, string][] = [["নাম", lead.name], ["ফোন", lead.phone], ...(lead.email ? [["Email", lead.email] as [string, string]] : []), ["ধরন", kindOf]];
  return wrap("enquiry", "নতুন enquiry", { নাম: lead.name, ফোন: lead.phone, ধরন: kindOf }, settings, {
    blocks: [{ rows }, { heading: "তাঁর বার্তা" }, { quote: lead.message }],
    buttons: [
      ...(dial.length >= 6 ? [{ label: "ফোন করুন", href: `tel:${dial}` }] : []),
      ...(number ? [{ label: "WhatsApp", href: `https://wa.me/${number}` }] : []),
      { label: "Admin-এ দেখুন", href: `${site}/admin/leads` },
    ],
  });
}
