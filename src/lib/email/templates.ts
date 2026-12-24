/**
 * The words the Admin can change: three emails and four WhatsApp messages. Pure, so the live preview in the browser and
 * the real sending on the server fill them in exactly the same way.
 */

export type EmailKind = "daily" | "weekly" | "enquiry";
export type ChatKind = "upcoming" | "gentle" | "reminder" | "firm";
export type TemplateKind = EmailKind | ChatKind;

export const EMAIL_KINDS: EmailKind[] = ["daily", "weekly", "enquiry"];
export const CHAT_KINDS: ChatKind[] = ["upcoming", "gentle", "reminder", "firm"];
export const isEmailKind = (kind: TemplateKind): kind is EmailKind => (EMAIL_KINDS as string[]).includes(kind);

export interface EmailWords {
  subject: string;
  title: string;
  intro: string;
  closing: string;
}
export interface ChatWords {
  text: string;
}
export type Field = keyof EmailWords | keyof ChatWords;
export type Words = Partial<Record<Field, string>>;
/** Only what the Admin changed is stored, so an untouched message follows the default. */
export type SavedWords = Partial<Record<TemplateKind, Words>>;

export const FIELDS: Record<"email" | "chat", Field[]> = { email: ["subject", "title", "intro", "closing"], chat: ["text"] };
export const fieldsOf = (kind: TemplateKind) => FIELDS[isEmailKind(kind) ? "email" : "chat"];
/** These cannot be left empty. */
const REQUIRED = new Set<Field>(["subject", "title", "text"]);
export const MAX_LENGTH: Record<Field, number> = { subject: 150, title: 120, intro: 800, closing: 800, text: 1000 };

export const DEFAULTS: Record<EmailKind, EmailWords> & Record<ChatKind, ChatWords> = {
  daily: { subject: "[Shopno Bilash] {খবর}", title: "আজ যা নতুন", intro: "গতবারের email-এর পর যা যা নতুন হয়েছে, শুধু সেটুকু।", closing: "" },
  weekly: { subject: "[Shopno Bilash] সাপ্তাহিক হিসাব: {কতজন} জনের বকেয়া {মোট বকেয়া}", title: "এই সপ্তাহের পুরো হিসাব", intro: "এখন পর্যন্ত সব বকেয়া, আর যেসব enquiry উত্তরের অপেক্ষায় আছে।", closing: "" },
  enquiry: { subject: "[Shopno Bilash] নতুন enquiry: {নাম}", title: "{নাম} যোগাযোগ করেছেন", intro: "Website থেকে নতুন enquiry এসেছে। দ্রুত যোগাযোগ করলে ভালো সাড়া পাওয়া যায়।", closing: "" },
  upcoming: { text: "প্রিয় {নাম},\nআপনার {ফ্ল্যাট}-এর পরবর্তী কিস্তি {টাকা}, পরিশোধের তারিখ {তারিখ}। আগেই জানিয়ে রাখলাম।\nধন্যবাদ,\nShopno Bilash Properties" },
  gentle: { text: "প্রিয় {নাম},\nআপনার {ফ্ল্যাট}-এর {টাকা} কিস্তির তারিখ পার হয়েছে। সুবিধামতো দ্রুত পরিশোধ করার অনুরোধ রইল। ইতিমধ্যে পরিশোধ করে থাকলে আমাদের জানাবেন।\nধন্যবাদ,\nShopno Bilash Properties" },
  reminder: { text: "প্রিয় {নাম},\nআপনার {ফ্ল্যাট}-এর {টাকা} কিস্তি {কত দিন দেরি} ধরে বকেয়া আছে। অনুগ্রহ করে এই সপ্তাহের মধ্যে পরিশোধ করুন। কোনো অসুবিধা থাকলে আমাদের সাথে কথা বলুন।\nধন্যবাদ,\nShopno Bilash Properties" },
  firm: { text: "প্রিয় {নাম},\nআপনার {ফ্ল্যাট}-এর {টাকা} কিস্তি {কত দিন দেরি} ধরে বকেয়া আছে। অনুগ্রহ করে অবিলম্বে পরিশোধ করুন অথবা আজই আমাদের অফিসে যোগাযোগ করুন।\nShopno Bilash Properties" },
};

export const VARIABLES: Record<TemplateKind, string[]> = {
  daily: ["খবর", "নতুন সংখ্যা", "মোট বকেয়া"],
  weekly: ["কতজন", "মোট বকেয়া", "নতুন enquiry"],
  enquiry: ["নাম", "ফোন", "ধরন"],
  upcoming: ["নাম", "টাকা", "তারিখ", "ফ্ল্যাট"],
  gentle: ["নাম", "টাকা", "কত দিন দেরি", "ফ্ল্যাট"],
  reminder: ["নাম", "টাকা", "কত দিন দেরি", "ফ্ল্যাট"],
  firm: ["নাম", "টাকা", "কত দিন দেরি", "ফ্ল্যাট"],
};

export const wordOf = (kind: TemplateKind, field: Field, saved?: SavedWords): string => saved?.[kind]?.[field] ?? (DEFAULTS[kind] as Words)[field] ?? "";

/** One pass, so a client whose name contains braces cannot pull in another value. */
export const fill = (text: string, values: Record<string, string>) => text.replace(/\{([^{}]*)\}/g, (whole, name: string) => values[name.trim()] ?? whole);

export interface WordError {
  kind: TemplateKind;
  field: Field;
  message: [en: string, bn: string];
}

export function checkWord(kind: TemplateKind, field: Field, value: string): WordError | null {
  const bad = (en: string, bn: string): WordError => ({ kind, field, message: [en, bn] });
  if (!value.trim()) return REQUIRED.has(field) ? bad("This cannot be empty.", "এটা খালি রাখা যাবে না।") : null;
  if (value.length > MAX_LENGTH[field]) return bad(`Too long (at most ${MAX_LENGTH[field]} characters).`, `বেশি লম্বা (সর্বোচ্চ ${MAX_LENGTH[field]} অক্ষর)।`);
  const names = [...value.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1].trim());
  const unknown = names.find((n) => !VARIABLES[kind].includes(n));
  if (unknown !== undefined) return bad(`{${unknown}} does not work here. Use the buttons.`, `{${unknown}} এখানে কাজ করবে না। Button চেপে বসান।`);
  if (/[{}]/.test(value.replace(/\{[^{}]*\}/g, ""))) return bad("A { or } is left open.", "একটি { বা } খোলা রয়ে গেছে।");
  return null;
}

/** Under a week late is gentle, under a month is a reminder, after that it is firm. */
export const toneFor = (daysLate: number): ChatKind => (daysLate >= 30 ? "firm" : daysLate >= 7 ? "reminder" : "gentle");

export interface ChatFacts {
  name: string;
  overdue: number;
  remaining: number;
  daysLate: number;
  unitLabels: string[];
  next?: { dueDate: string; amount: number };
}

export const taka = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;
const niceDate = (iso: string) => {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
};

export function chatValues(d: ChatFacts): Record<string, string> {
  return {
    নাম: d.name,
    টাকা: taka(d.overdue > 0 ? d.overdue : (d.next?.amount ?? d.remaining)),
    "কত দিন দেরি": `${Math.max(1, d.daysLate)} দিন`,
    ফ্ল্যাট: d.unitLabels.length ? `ফ্ল্যাট ${d.unitLabels.join(", ")}` : "ফ্ল্যাট",
    তারিখ: d.next ? niceDate(d.next.dueDate) : "",
  };
}

/** The WhatsApp message for one client, in the tone that fits how late they are. */
export function chatMessage(d: ChatFacts, saved?: SavedWords): string {
  if (d.overdue <= 0 && !d.next) return `প্রিয় ${d.name},\nআপনার ${chatValues(d)["ফ্ল্যাট"]}-এর ${taka(d.remaining)} এখনো বাকি আছে।\nধন্যবাদ,\nShopno Bilash Properties`;
  return fill(wordOf(d.overdue > 0 ? toneFor(d.daysLate) : "upcoming", "text", saved), chatValues(d));
}
