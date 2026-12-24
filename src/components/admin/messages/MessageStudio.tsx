"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Bell, BellOff, CheckCircle2, Mail, MessageCircle, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { useUiLanguage } from "@/components/ui/UiLanguage";
import { saveMessagesAction, sendTestAction, type MessageDraft } from "@/app/admin/settings/messages/actions";
import { dhakaDay, headline, isMuted, nextRun, planDigest, SEND_HOURS, type DigestFacts, type DigestState, type EmailSettings, type EnquiryFacts } from "@/lib/email/digest";
import { previewChat, previewEmail } from "@/lib/email/preview";
import { CHAT_KINDS, checkWord, DEFAULTS, EMAIL_KINDS, fieldsOf, isEmailKind, taka, VARIABLES, wordOf, type Field, type TemplateKind, type Words } from "@/lib/email/templates";
import { renderEmail } from "@/lib/emailTemplate";
import { cn } from "@/lib/utils";
import { EmailFrame } from "./EmailFrame";

type Pair = [en: string, bn: string];

const KINDS: Record<TemplateKind, { name: Pair; when: Pair }> = {
  daily: { name: ["Morning news", "সকালের খবর"], when: ["Goes only on a morning when something is new.", "শুধু যেদিন নতুন কিছু থাকে সেদিন সকালে যায়।"] },
  weekly: { name: ["Weekly summary", "সাপ্তাহিক হিসাব"], when: ["Once a week, with everyone who owes money. It replaces that day's morning news.", "সপ্তাহে একবার, যাদের বকেয়া আছে সবার তালিকা। সেদিন আলাদা সকালের খবর যায় না।"] },
  enquiry: { name: ["New enquiry", "নতুন enquiry"], when: ["At once, each time someone writes from the website.", "Website থেকে কেউ লিখলেই সাথে সাথে যায়।"] },
  upcoming: { name: ["Coming due", "সামনের কিস্তি"], when: ["For a client whose next installment is not late yet.", "যাঁর পরের কিস্তির তারিখ এখনো আসেনি।"] },
  gentle: { name: ["Gentle", "নরম"], when: ["Under 7 days late.", "৭ দিনের কম দেরি।"] },
  reminder: { name: ["Reminder", "মনে করিয়ে দেওয়া"], when: ["7 to 29 days late.", "৭ থেকে ২৯ দিন দেরি।"] },
  firm: { name: ["Firm", "শক্ত"], when: ["30 days late or more.", "৩০ দিন বা তার বেশি দেরি।"] },
};
const FIELD_NAME: Record<Field, Pair> = { subject: ["Subject", "Subject"], title: ["Big title", "বড় শিরোনাম"], intro: ["Opening words", "শুরুর কথা"], closing: ["Closing words (optional)", "শেষের কথা (না দিলেও চলে)"], text: ["Message", "Message"] };
const WEEKDAYS: Pair[] = [["Sunday", "রবিবার"], ["Monday", "সোমবার"], ["Tuesday", "মঙ্গলবার"], ["Wednesday", "বুধবার"], ["Thursday", "বৃহস্পতিবার"], ["Friday", "শুক্রবার"], ["Saturday", "শনিবার"]];

const draftOf = ({ on, hour, weekday, mutes, words }: EmailSettings): MessageDraft => ({ on, hour, weekday, mutes, words });
const card = "border-border bg-surface-raised rounded-xl border p-4 sm:p-5";

interface Props {
  settings: EmailSettings;
  state: DigestState;
  /** The records as they will stand when the next email is due. */
  facts: DigestFacts;
  enquiry: EnquiryFacts | null;
  site: string;
  now: string;
  configured: boolean;
}

export function MessageStudio({ settings, state, facts, enquiry, site, now, configured }: Props) {
  const { locale } = useUiLanguage();
  const L = ([en, bn]: Pair) => (locale === "bn" ? bn : en);
  const [saved, setSaved] = useState(() => draftOf(settings));
  const [draft, setDraft] = useState(saved);
  const [kind, setKind] = useState<TemplateKind>("daily");
  const [notice, setNotice] = useState<{ ok: boolean; text: Pair } | null>(null);
  const [saving, startSave] = useTransition();
  const [testing, startTest] = useTransition();
  const boxes = useRef<Partial<Record<Field, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const lastField = useRef<Field | null>(null);

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const live = useMemo<EmailSettings>(() => ({ ...settings, ...draft }), [settings, draft]);
  const errors = fieldsOf(kind).map((f) => checkWord(kind, f, wordOf(kind, f, draft.words))).filter((e) => e !== null);
  const change = (patch: Partial<MessageDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setNotice(null);
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setWord(field: Field, value: string) {
    lastField.current = field;
    const own: Words = { ...draft.words[kind], [field]: value };
    if (value === (DEFAULTS[kind] as Words)[field]) delete own[field];
    const words = { ...draft.words, [kind]: own };
    if (!Object.keys(own).length) delete words[kind];
    change({ words });
  }

  function insert(name: string) {
    const fields = fieldsOf(kind);
    const field = lastField.current && fields.includes(lastField.current) ? lastField.current : fields[0];
    const box = boxes.current[field];
    const value = wordOf(kind, field, draft.words);
    const from = box?.selectionStart ?? value.length;
    const to = box?.selectionEnd ?? from;
    const piece = `{${name}}`;
    setWord(field, value.slice(0, from) + piece + value.slice(to));
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(from + piece.length, from + piece.length);
    });
  }

  function save() {
    startSave(async () => {
      try {
        const sending = draft;
        const { ok, error } = await saveMessagesAction(sending);
        if (error) setKind(error.kind);
        if (ok) setSaved(sending);
        setNotice(ok ? { ok, text: ["Saved.", "Save হয়েছে।"] } : { ok, text: error?.message ?? ["Could not save. Try again.", "Save হয়নি। আবার চেষ্টা করুন।"] });
      } catch {
        setNotice({ ok: false, text: ["Could not save. Check the internet and try again.", "Save হয়নি। Internet দেখে আবার চেষ্টা করুন।"] });
      }
    });
  }

  function test() {
    if (!isEmailKind(kind)) return;
    startTest(async () => {
      try {
        const { result, error } = await sendTestAction(kind, draft.words);
        const texts: Record<typeof result, Pair> = {
          sent: ["Test sent. Look in your inbox.", "Test email পাঠানো হয়েছে। Inbox দেখুন।"],
          failed: error?.message ?? ["The test could not be sent.", "Test email পাঠানো যায়নি।"],
          off: ["Email is not set up on this server.", "এই server-এ email চালু করা নেই।"],
          wait: ["Too many tests. Try again in an hour.", "অনেকবার test হয়েছে। এক ঘণ্টা পরে চেষ্টা করুন।"],
        };
        setNotice({ ok: result === "sent", text: texts[result] });
      } catch {
        setNotice({ ok: false, text: ["The test could not be sent.", "Test email পাঠানো যায়নি।"] });
      }
    });
  }

  // ---- what happens next ----
  const next = nextRun(live, state, new Date(now));
  const plan = useMemo(() => planDigest(facts, state, live), [facts, state, live]);
  const sameDay = dhakaDay(next) === dhakaDay(new Date(now));
  const nextAt = `${sameDay ? L(["Today", "আজ"]) : L(["Tomorrow", "কাল"])}, ${L(WEEKDAYS[new Date(`${dhakaDay(next)}T00:00:00Z`).getUTCDay()])} ${L([`${live.hour}:00 am`, `সকাল ${live.hour}টা`])}`;
  const old = plan.unchanged.length + plan.muted.length;
  const isWeeklyDay = new Date(`${dhakaDay(new Date(facts.now))}T00:00:00Z`).getUTCDay() === live.weekday && live.on.weekly;
  const reason: Pair = plan.kind
    ? plan.kind === "weekly"
      ? ["The weekly summary will go.", "সাপ্তাহিক হিসাব যাবে।"]
      : [`The morning news will go: ${headline(plan)}`, `সকালের খবর যাবে: ${headline(plan)}`]
    : !live.on.daily && !isWeeklyDay
      ? ["No email: the morning news is turned off.", "Email যাবে না: সকালের খবর বন্ধ করা আছে।"]
      : old
        ? [`No email: nothing new. ${old} client(s) still owe, same as before.`, `Email যাবে না: নতুন কিছু নেই। ${old} জনের বকেয়া আগের মতোই আছে।`]
        : ["No email: there is nothing new.", "Email যাবে না: নতুন কিছু নেই।"];

  // ---- preview ----
  const email = useMemo(() => {
    if (!isEmailKind(kind)) return null;
    const { subject, content, sample } = previewEmail(kind, facts, state, live, enquiry, site);
    return { subject, sample, html: renderEmail(content, new Date(kind === "enquiry" ? now : facts.now)).html };
  }, [kind, facts, state, live, enquiry, site, now]);
  const chat = isEmailKind(kind) ? null : previewChat(kind, facts, live);
  const sample = email?.sample ?? chat?.sample;

  const tab = (k: TemplateKind) => (
    <button
      key={k}
      type="button"
      aria-pressed={k === kind}
      onClick={() => {
        setKind(k);
        lastField.current = null;
      }}
      className={cn("rounded-lg border px-3.5 py-2.5 text-sm font-semibold", k === kind ? "bg-accent text-accent-foreground border-accent" : "border-border-strong text-fg hover:bg-surface")}
    >
      {L(KINDS[k].name)}
      {draft.words[k] && <span className="ml-1.5 text-xs font-normal opacity-80">({L(["edited", "বদলানো"])})</span>}
    </button>
  );

  const saveRow = (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" onClick={save} loading={saving} disabled={!dirty || !!errors.length}>{L(["Save", "Save করুন"])}</Button>
      {dirty && !notice && <span className="text-warning text-sm">{L(["Not saved yet", "এখনো save হয়নি"])}</span>}
      {notice && <span role={notice.ok ? "status" : "alert"} className={cn("text-sm font-semibold", notice.ok ? "text-accent-strong" : "text-error")}>{L(notice.text)}</span>}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6">
      {!configured && <p className="border-error bg-error-soft text-error rounded-xl border p-4 font-semibold">{L(["Email is not set up on this server, so nothing is sent. You can still edit and preview.", "এই server-এ email চালু করা নেই, তাই কিছু পাঠানো হবে না। তবু লেখা বদলানো ও দেখা যাবে।"])}</p>}

      <section className={cn(card, "flex items-start gap-3")}>
        {plan.kind ? <Bell aria-hidden className="text-accent mt-0.5 size-6 shrink-0" /> : <BellOff aria-hidden className="text-fg-subtle mt-0.5 size-6 shrink-0" />}
        <div className="min-w-0">
          <p className="text-fg-subtle text-sm">{L(["Next", "এরপর"])}: {nextAt}</p>
          <p className="font-semibold break-words">{L(reason)}</p>
          <p className="text-fg-muted mt-1 text-sm">{L(["This changes if something new happens before then. Urgent security alerts always come at once and cannot be turned off.", "এর মধ্যে নতুন কিছু হলে এটা বদলাবে। জরুরি নিরাপত্তা সতর্কবার্তা সবসময় সাথে সাথে আসে, বন্ধ করা যায় না।"])}</p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex w-full items-center gap-2 text-sm font-semibold sm:w-44"><Mail aria-hidden className="size-4" />{L(["Emails to you", "আপনার কাছে email"])}</span>
          {EMAIL_KINDS.map(tab)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex w-full items-center gap-2 text-sm font-semibold sm:w-44"><MessageCircle aria-hidden className="size-4" />{L(["WhatsApp to clients", "গ্রাহকের WhatsApp"])}</span>
          {CHAT_KINDS.map(tab)}
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className={cn(card, "flex min-w-0 flex-col gap-4")}>
          <div>
            <h2 className="text-lg font-semibold">{L(KINDS[kind].name)}</h2>
            <p className="text-fg-muted text-sm">{L(KINDS[kind].when)}</p>
          </div>
          <div>
            <p className="text-sm font-semibold">{L(["Press to add where the cursor is", "Cursor যেখানে আছে সেখানে বসাতে চাপুন"])}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {VARIABLES[kind].map((name) => (
                <button key={name} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(name)} className="border-accent text-accent hover:bg-accent-soft rounded-full border px-3 py-1.5 text-sm font-semibold">{`{${name}}`}</button>
              ))}
            </div>
          </div>
          {fieldsOf(kind).map((field) => {
            const value = wordOf(kind, field, draft.words);
            const error = errors.find((e) => e.field === field);
            const shared = { label: L(FIELD_NAME[field]), value, error: error && L(error.message), onFocus: () => void (lastField.current = field) };
            return field === "subject" || field === "title" ? (
              <Input key={kind + field} {...shared} ref={(el) => void (boxes.current[field] = el)} onChange={(e) => setWord(field, e.target.value)} />
            ) : (
              <Textarea key={kind + field} {...shared} rows={field === "text" ? 9 : 3} ref={(el) => void (boxes.current[field] = el)} onChange={(e) => setWord(field, e.target.value)} />
            );
          })}
          {saveRow}
          <div className="flex flex-wrap gap-2">
            {isEmailKind(kind) && (
              <Button type="button" variant="outline" size="sm" onClick={test} loading={testing} disabled={!configured || !!errors.length}><Send aria-hidden className="size-4" />{L(["Send me a test", "আমাকে test পাঠান"])}</Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!draft.words[kind]}
              onClick={() => {
                const words = { ...draft.words };
                delete words[kind];
                change({ words });
              }}
            >
              <RotateCcw aria-hidden className="size-4" />{L(["Back to the original wording", "আগের লেখায় ফিরুন"])}
            </Button>
          </div>
        </section>

        <section className={cn(card, "min-w-0")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{L(["Live preview", "Live preview"])}</h2>
            <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", sample ? "bg-surface text-fg-muted" : "bg-accent-soft text-accent-strong")}>{sample ? L(["Example data", "নমুনা তথ্য"]) : L(["Your real data", "আপনার আসল তথ্য"])}</span>
          </div>
          {email && (
            <div className="border-border mt-3 overflow-hidden rounded-xl border">
              <p className="border-border border-b px-4 py-3 text-sm break-words"><span className="text-fg-subtle">Subject: </span><b>{email.subject}</b></p>
              <EmailFrame html={email.html} title={L(["Email preview", "Email-এর preview"])} />
            </div>
          )}
          {chat && (
            <div className="mt-3 rounded-xl bg-[#efe7dd] p-4">
              <p className="mb-2 text-xs font-semibold text-[#54656f]">{chat.name}</p>
              <p className="ml-auto w-fit max-w-[92%] rounded-xl rounded-tr-none bg-[#d9fdd3] px-3.5 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap text-[#111b21]">{chat.text}</p>
            </div>
          )}
          {chat && <p className="text-fg-muted mt-3 text-sm">{L(["The WhatsApp button in Simba and in your emails opens with this written. Nothing goes until you press send yourself.", "Simba আর email-এর WhatsApp button চাপলে এই লেখা তৈরি থাকবে। আপনি নিজে send না চাপা পর্যন্ত কিছু যায় না।"])}</p>}
        </section>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section className={cn(card, "flex flex-col gap-4")}>
          <h2 className="text-lg font-semibold">{L(["When emails come", "কখন email আসবে"])}</h2>
          {EMAIL_KINDS.map((k) => (
            <Switch key={k} label={L(KINDS[k].name)} description={L(KINDS[k].when)} checked={draft.on[k]} onChange={(e) => change({ on: { ...draft.on, [k]: e.target.checked } })} />
          ))}
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={L(["Time in the morning", "সকাল কয়টায়"])} value={String(draft.hour)} onChange={(e) => change({ hour: Number(e.target.value) })} options={SEND_HOURS.map((h) => ({ value: String(h), label: L([`${h}:00 am`, `সকাল ${h}টা`]) }))} />
            <Select label={L(["Weekly summary on", "সাপ্তাহিক হিসাব কোন দিন"])} value={String(draft.weekday)} onChange={(e) => change({ weekday: Number(e.target.value) })} options={[6, 0, 1, 2, 3, 4, 5].map((d) => ({ value: String(d), label: L(WEEKDAYS[d]) }))} />
          </div>
          {saveRow}
        </section>

        <section className={cn(card, "flex flex-col gap-3")}>
          <div>
            <h2 className="text-lg font-semibold">{L(["Stay quiet about a client", "কোনো গ্রাহককে নিয়ে চুপ থাকা"])}</h2>
            <p className="text-fg-muted text-sm">{L(["For example, when they have promised a date. They still appear in the weekly summary.", "যেমন, তিনি টাকা দেওয়ার তারিখ জানিয়েছেন। সাপ্তাহিক হিসাবে তবু থাকবেন।"])}</p>
          </div>
          {!facts.late.length && <p className="text-fg-muted flex items-center gap-2 text-sm"><CheckCircle2 aria-hidden className="text-accent size-4" />{L(["Nobody is late.", "কারও কিস্তি দেরি নেই।"])}</p>}
          <ul className="divide-border divide-y">
            {facts.late.map((c) => {
              const quiet = isMuted(live, c.customerId, dhakaDay(new Date(now)));
              return (
                <li key={c.customerId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{c.name}</p>
                    <p className="text-fg-muted text-sm">{taka(c.overdue)} · {L([`${Math.max(1, c.daysLate)} days late`, `${Math.max(1, c.daysLate)} দিন দেরি`])}{quiet && ` · ${L(["quiet until", "চুপ থাকবে"])} ${draft.mutes[c.customerId]}${L(["", " পর্যন্ত"])}`}</p>
                  </div>
                  <div className="flex gap-2">
                    {quiet ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const mutes = { ...draft.mutes };
                          delete mutes[c.customerId];
                          change({ mutes });
                        }}
                      >
                        {L(["Tell me again", "আবার জানান"])}
                      </Button>
                    ) : (
                      [7, 15, 30].map((d) => (
                        <Button key={d} type="button" variant="outline" size="sm" aria-label={L([`Quiet about ${c.name} for ${d} days`, `${c.name}: ${d} দিন চুপ`])} onClick={() => change({ mutes: { ...draft.mutes, [c.customerId]: dhakaDay(new Date(Date.parse(now) + d * 86_400_000)) } })}>
                          {L([`${d} days`, `${d} দিন`])}
                        </Button>
                      ))
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {!!facts.late.length && saveRow}
        </section>
      </div>
    </div>
  );
}
