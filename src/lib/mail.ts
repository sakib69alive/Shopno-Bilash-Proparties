import "server-only";
import { renderEmail, type EmailContent } from "@/lib/emailTemplate";

/**
 * Email through Resend's HTTP API. Without a key everything still works; nothing is sent.
 * `onceKey`: Resend accepts one email per key per day, so a retry after a lost answer cannot arrive twice.
 */
export async function sendMail(to: string | undefined, subject: string, content: EmailContent, { replyTo, onceKey }: { replyTo?: string; onceKey?: string } = {}): Promise<boolean> {
  if (!process.env.RESEND_API_KEY || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...(onceKey ? { "Idempotency-Key": onceKey } : {}) },
      body: JSON.stringify({
        from: process.env.SECURITY_ALERT_FROM || "onboarding@resend.dev",
        to,
        subject: subject.replace(/[\r\n]+/g, " ").slice(0, 180),
        ...renderEmail(content),
        reply_to: replyTo,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return true;
    const problem = ((await res.json().catch(() => null)) as { name?: string } | null)?.name;
    // The key was already used with slightly different content: the earlier try did go through.
    if (onceKey && problem === "invalid_idempotent_request") return true;
    console.error("Email not sent:", res.status, problem ?? "");
    return false;
  } catch {
    return false;
  }
}
