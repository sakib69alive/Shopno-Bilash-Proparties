import { MessageCircle } from "lucide-react";
import { T } from "@/components/admin/accounting/T";
import { buttonVariants } from "@/components/ui/Button";

/** Each owner's own message, ready to send. Opening WhatsApp only writes it; the Admin presses send. */
export function OwnerMessages({ messages }: { messages: { id: string; name: string; text: string; href?: string }[] }) {
  return (
    <section className="border-border bg-surface-raised flex flex-col gap-3 rounded-lg border p-4">
      <h2 className="text-label text-fg-subtle uppercase"><T en="Send each owner their own message" bn="প্রত্যেক মালিককে তাঁর নিজের message পাঠান" /></h2>
      <p className="text-body-sm text-fg-muted"><T en="Owners with app access already have the notice there. For WhatsApp, press the button and then send." bn="যাঁদের app আছে তাঁরা সেখানে notice পেয়ে গেছেন। WhatsApp-এর জন্য button চেপে send করুন।" /></p>
      <ul className="divide-border divide-y">
        {messages.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-body-sm font-semibold">{m.name}</span>
              {m.href ? (
                <a href={m.href} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <MessageCircle aria-hidden className="size-3.5" />
                  WhatsApp
                </a>
              ) : (
                <span className="text-caption text-warning"><T en="No usable phone number" bn="ঠিক phone number নেই" /></span>
              )}
            </div>
            <details>
              <summary className="text-caption text-fg-subtle cursor-pointer"><T en="Read the message" bn="message পড়ে দেখুন" /></summary>
              <pre className="bg-surface text-body-sm mt-2 rounded-md p-3 whitespace-pre-wrap font-sans">{m.text}</pre>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
