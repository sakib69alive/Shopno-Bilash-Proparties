"use client";

import { Honeypot } from "@/components/shared/Honeypot";
import { createContext, useContext, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUpRight, Check } from "lucide-react";
import { PremiumSelect } from "@/components/ui/PremiumSelect";
import { submitPublicEnquiry } from "@/features/crm/publicEnquiry";
import s from "./Partners.module.css";

const options = [
  { value: "landowner", label: "Landowner / Property owner" },
  { value: "investor", label: "Investor / Capital partner" },
  { value: "development-partner", label: "Development partner" },
  { value: "other", label: "Other" },
];

const Partnership = createContext<{ kind: string; choose: (value: string) => void } | null>(null);

export function PartnershipProvider({ children }: { children: ReactNode }) {
  const [kind, choose] = useState("landowner");
  return <Partnership.Provider value={{ kind, choose }}>{children}</Partnership.Provider>;
}

export function EnquiryLink({ kind, children }: { kind: string; children: ReactNode }) {
  const selection = useContext(Partnership);
  return <a className={s.link} href="#enquiry" onClick={() => selection?.choose(kind)}>
    {children} <ArrowDown size={17} aria-hidden />
  </a>;
}

export function PartnershipEnquiry() {
  const { kind, choose } = useContext(Partnership)!;
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const land = kind === "landowner";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "idle") return;
    const form = new FormData(event.currentTarget);
    setStatus("sending");
    setError("");
    try {
      const result = await submitPublicEnquiry(form);
      if (result.ok) {
        setStatus("sent");
        return;
      }
      setError(result.error || "Please check the details and try again.");
    } catch {
      setError("We couldn’t send your enquiry. Please try again.");
    }
    setStatus("idle");
  }

  return <section id="enquiry" className={s.dark}>
    <div className={s.split}>
      <div>
        <p className={s.label}>Partnership enquiry</p>
        <h2>Let’s <em>talk.</em></h2>
        <p className={s.copy}>{land
          ? "Tell us about your land and what you’d like to build. A rough plot size and neighbourhood are enough to get started."
          : "Tell us which project interests you and how you’d like to be involved. Our team will follow up directly."}</p>
      </div>
      {status === "sent" ? <div role="status" className={s.success}>
        <Check aria-hidden /><h3>Thank you.</h3><p>We’ve received your enquiry and will be in touch.</p>
      </div> : <form className={s.form} onSubmit={handleSubmit}>
        <PremiumSelect tone="dark" label="I’m enquiring as" name="partnershipType"
          options={options} value={kind} onValueChange={choose} />
        <div className={s.row}>
          <label>Full name<input name="name" autoComplete="name" required maxLength={120} pattern={String.raw`.*\S.*`} /></label>
          <label>Phone<input name="phone" type="tel" autoComplete="tel" required maxLength={40} pattern={String.raw`.*\d.*`} /></label>
        </div>
        <label>Email (optional)<input name="email" type="email" autoComplete="email" maxLength={160} /></label>
        <label>Land or project details (optional)<input name="propertyInfo" maxLength={500}
          placeholder={land ? "Location and plot size" : "Project name or area of interest"} /></label>
        <label>Message<textarea name="message" required maxLength={4000} rows={4} placeholder="What would you like to discuss?" /></label>
        {error && <p role="alert">{error}</p>}
        <button className={s.primary} type="submit" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Send enquiry"} <ArrowUpRight size={18} aria-hidden />
        </button>
        <Honeypot />
      </form>}
    </div>
  </section>;
}
