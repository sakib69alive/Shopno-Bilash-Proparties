"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { leadRepository } from "@/features/crm/repository";
import { takeAttempt, takeBurst } from "@/lib/auth/rateLimiter";
import { emergencyUntil, isBlocked, reportBot } from "@/lib/security/guard";
import { requestContext } from "@/lib/security/extension";
import { notifyNewEnquiry } from "@/lib/notify";

export interface PublicEnquiryResult {
  ok: boolean;
  error?: string;
}

const SOURCE_LABEL: Record<string, string> = {
  general: "General",
  property: "Property",
  project: "Project",
  landowner: "Landowner",
  investor: "Investor",
  "development-partner": "Development partner",
  construction: "Construction",
  other: "Other",
};

function humanize(key: string) {
  return key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
}

/**
 * Public website enquiry → a `Lead` the admin sees at /admin/leads. Used by the
 * desktop and phone contact forms and the Landowners & Partners forms. Every
 * field beyond name/phone/email/message is kept as a readable line in the
 * lead's notes, so nothing the visitor typed is lost.
 */
export async function submitPublicEnquiry(formData: FormData): Promise<PublicEnquiryResult> {
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  const name = text("name").slice(0, 120);
  const phone = text("phone").slice(0, 40);
  const email = text("email").slice(0, 160);
  const message = text("message").slice(0, 4000);

  // A bot filled the hidden field: tell it all went well and keep nothing.
  if (text("company_website")) {
    await reportBot("hidden form field").catch(() => {});
    return { ok: true };
  }
  if ((await isBlocked((await requestContext()).ip)) || (await emergencyUntil())) {
    return { ok: false, error: "The form is closed for a short while. Please call or WhatsApp us." };
  }

  if (!name || !message || (!phone && !email)) return { ok: false, error: "Please fill in your name, a way to reach you and a message." };
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "Please enter a valid email." };

  // Site-wide ceiling: the per-contact limit below is dodged by typing a different email each time, which would flood the
  // inbox and grow the limiter table without end. 40 enquiries an hour is far above any real day for this company.
  if (!(await takeBurst("enquiry:site-wide", 40, 60 * 60 * 1000))) {
    return { ok: false, error: "We are receiving a lot of messages right now. Please call or WhatsApp us, or try again in an hour." };
  }

  // Same DB-backed limiter the logins use (5 per 15 min), keyed per contact — keeps a script from flooding the inbox.
  if (!(await takeAttempt(`enquiry:${(email || phone).toLowerCase()}`))) {
    return { ok: false, error: "Too many enquiries from this contact. Please try again later." };
  }

  const type = text("enquiryType") || text("partnershipType") || "general";
  const skip = new Set(["name", "phone", "email", "message", "enquiryType", "partnershipType"]);
  const lines: string[] = [`Message: ${message}`];
  let extra = 0;
  for (const [key, value] of formData.entries()) {
    if (extra >= 25) break; // a real form has a handful of fields; never store an arbitrary pile of them
    if (skip.has(key) || typeof value !== "string" || !value.trim()) continue;
    extra += 1;
    lines.push(`${humanize(key.slice(0, 60))}: ${value.trim().slice(0, 500)}`);
  }

  const now = new Date().toISOString();
  const lead = await leadRepository.create({
    id: randomUUID(),
    name,
    phone: phone || "Not provided",
    email: email || undefined,
    source: `Website – ${SOURCE_LABEL[type] ?? humanize(type)}`,
    notes: lines.join("\n"),
    status: "new",
    createdAt: now,
    updatedAt: now,
    createdBy: "website",
  });

  // The visitor's answer must not wait for, or fail with, the email.
  after(() => notifyNewEnquiry(lead).catch((error) => console.error("Enquiry email failed:", (error as Error).message)));

  revalidatePath("/admin/leads");
  return { ok: true };
}
