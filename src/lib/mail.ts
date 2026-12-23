import "server-only";
import { renderEmail, type EmailContent } from "@/lib/emailTemplate";

/** Email through Resend's HTTP API. Without a key everything still works; nothing is sent. */
export async function sendMail(to: string | undefined, subject: string, content: EmailContent, replyTo?: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.SECURITY_ALERT_FROM || "onboarding@resend.dev",
        to,
        subject: subject.replace(/[\r\n]+/g, " ").slice(0, 180),
        ...renderEmail(content),
        reply_to: replyTo,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("Email not sent:", res.status);
    return res.ok;
  } catch {
    return false;
  }
}
