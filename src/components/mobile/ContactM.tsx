"use client";

import { Honeypot } from "@/components/shared/Honeypot";
import { useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, ChevronDown, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { contactPaths } from "@/content/contact";
import { usePageHeaderVariant } from "@/components/navigation/HeaderVariantContext";
import { telHref, whatsappHref } from "@/lib/contactLinks";
import { useContactInfo } from "./MobileChrome";
import { TextField } from "./Fields";
import { PremiumSelect } from "@/components/ui/PremiumSelect";
import { submitPublicEnquiry } from "@/features/crm/publicEnquiry";
import {
  DEVELOPMENT_INTENTION_OPTIONS,
  INVESTMENT_INTEREST_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
} from "@/components/contact/EnquiryForm";
import type { EnquiryContext, EnquiryProjectOption } from "@/components/contact/ContactExperience";
import s from "./Enquire.module.css";

const CONTACT_METHODS = [{ value: "phone", label: "Phone" }, { value: "email", label: "Email" }];

type Props = {
  context: EnquiryContext;
  projects: EnquiryProjectOption[];
  hours?: string;
  address?: string;
  email?: string;
};

export function ContactM({ context, projects, hours, address, email }: Props) {
  usePageHeaderVariant("overlay");
  const { phone, whatsapp } = useContactInfo();
  const initial = contactPaths.find(path => path.value === context.enquiryType);
  const [type, setType] = useState(initial?.value ?? (context.unitName ? "property" : context.projectName ? "project" : "general"));
  const formRef = useRef<HTMLFormElement>(null);
  const [method, setMethod] = useState("phone");
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [error, setError] = useState("");
  const projectOptions = projects.map(({ name }) => ({ value: name, label: name }));
  const constructionTypeOptions = Array.from(new Set(projects.map(p => p.projectType))).map(value => ({ value, label: value }));
  const hasDetails = type !== "general" && !(type === "project" && context.projectName);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "loading") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const phoneValue = String(data.get("phone") ?? "").trim();
    const emailValue = String(data.get("email") ?? "").trim();
    const invalid = [
      [!String(data.get("name")).trim(), "name", "Please enter your name."],
      [(method === "phone" || phoneValue) && (!/^\+?[\d ().-]+$/.test(phoneValue) || !/^\d{7,15}$/.test(phoneValue.replace(/\D/g, ""))), "phone", "Enter a valid phone number with 7 to 15 digits."],
      [(method === "email" || emailValue) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue), "email", "Enter a valid email address."],
      [!String(data.get("message")).trim(), "message", "Please add a short message."],
    ] as const;
    for (const [failed, field, reason] of invalid) {
      if (failed) {
        const input = form.elements.namedItem(field) as HTMLInputElement | HTMLTextAreaElement;
        input.setCustomValidity(reason);
        input.reportValidity();
        return;
      }
    }
    setStatus("loading");
    setError("");
    try {
      const result = await submitPublicEnquiry(data);
      if (result.ok) {
        setStatus("success");
        return;
      }
      setError(result.error || "Please try again.");
    } catch {
      setError("We couldn’t send your enquiry. Please check your connection and try again.");
    }
    setStatus("idle");
  }

  return (
    <div className={s.page} data-overlay-hero data-header-tone="dark">
      <div className={s.layout}>
        <section className={s.intro}>
          <h1>Get in <em>touch.</em></h1>
          <p>Ask about a home, arrange a visit or discuss your land with our team.</p>
          <div className={s.links}>
            {whatsapp && <a href={whatsappHref(whatsapp)} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden />WhatsApp</a>}
            {phone && <a href={telHref(phone)}><Phone aria-hidden />Call us</a>}
            {email && <a href={`mailto:${email}`}>Email us <ArrowUpRight aria-hidden /></a>}
          </div>
        </section>
        {status === "success" ? (
          <div role="status" className={s.success}>
            <Check aria-hidden />
            <h2>Enquiry received.</h2>
            <p>Thank you. Our team will follow up by {method}.</p>
            <Link href="/projects">Explore projects ↗</Link>
          </div>
        ) : (
          <form ref={formRef} className={s.form} onSubmit={handleSubmit} onChange={event => {
            const el = event.target;
            if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.setCustomValidity("");
            setError("");
          }}>
            <fieldset disabled={status === "loading"}>
              <legend>Your enquiry</legend>
              {(context.projectName || context.unitName) && <p>{[context.projectName, context.unitName].filter(Boolean).join(" · ")}</p>}
              {context.projectName && <input type="hidden" name="project" value={context.projectName} />}
              {context.unitName && <input type="hidden" name="unit" value={context.unitName} />}
              <PremiumSelect
                className={s.select}
                tone="dark"
                label="What can we help with?"
                name="enquiryType"
                options={contactPaths}
                value={type}
                onValueChange={value => {
                  setType(value);
                  setError("");
                }}
              />
              <div className={s.row}>
                <label>Full name<input name="name" autoComplete="name" required maxLength={120} /></label>
                <PremiumSelect
                  className={s.select}
                  tone="dark"
                  label="Reply by"
                  name="contactMethod"
                  options={CONTACT_METHODS}
                  value={method}
                  onValueChange={value => {
                    setMethod(value);
                    setError("");
                    formRef.current?.querySelectorAll("input").forEach(input => input.setCustomValidity(""));
                  }}
                />
              </div>
              <div className={s.row}>
                <label>Phone{method !== "phone" && " (optional)"}<input type="tel" name="phone" autoComplete="tel" required={method === "phone"} maxLength={40} /></label>
                <label>Email{method !== "email" && " (optional)"}<input type="email" name="email" autoComplete="email" required={method === "email"} maxLength={160} /></label>
              </div>
              <label>Message<textarea name="message" required rows={3} maxLength={4000} placeholder="What would you like to know?" /></label>
              {hasDetails && <details key={type}>
                <summary>Additional details (optional)<ChevronDown aria-hidden /></summary>
                <div className={s.extra}>
                  {(type === "property" || type === "project") && (
                    <>
                      {!context.projectName && (
                        <PremiumSelect
                          className={s.select}
                          tone="dark"
                          name="projectOfInterest"
                          label="Project"
                          anyLabel="Select a development"
                          options={projectOptions}
                        />
                      )}
                      {type === "property" && !context.unitName && (
                        <TextField name="unitOfInterest" label="Property / unit" placeholder="e.g. 3-bedroom, 5th floor" />
                      )}
                      {type === "property" && (
                        <>
                          <PremiumSelect
                            className={s.select}
                            tone="dark"
                            name="propertyType"
                            label="Property type"
                            anyLabel="Any"
                            options={PROPERTY_TYPE_OPTIONS}
                          />
                          <TextField name="budget" label="Approximate budget" placeholder="e.g. BDT 80 lakh to 1.2 crore" />
                        </>
                      )}
                    </>
                  )}

                  {type === "land-jv" && (
                    <>
                      <TextField name="landLocation" label="Land location" placeholder="e.g. Uttara, Dhaka" />
                      <TextField name="landSize" label="Approximate land size" placeholder="e.g. 5 Katha" />
                      <PremiumSelect
                        className={s.select}
                        tone="dark"
                        name="developmentIntention"
                        label="Development intention"
                        anyLabel="Select one"
                        options={DEVELOPMENT_INTENTION_OPTIONS}
                      />
                    </>
                  )}

                  {type === "investment" && (
                    <>
                      <PremiumSelect
                        className={s.select}
                        tone="dark"
                        name="investmentInterest"
                        label="Interest type"
                        anyLabel="Select one"
                        options={INVESTMENT_INTEREST_OPTIONS}
                      />
                      {!context.projectName && (
                        <PremiumSelect
                          className={s.select}
                          tone="dark"
                          name="projectOfInterest"
                          label="Project / opportunity"
                          anyLabel="Any / not sure yet"
                          options={projectOptions}
                        />
                      )}
                    </>
                  )}

                  {type === "construction" && (
                    <>
                      <PremiumSelect
                        className={s.select}
                        tone="dark"
                        name="constructionProjectType"
                        label="Project type"
                        anyLabel="Select one"
                        options={constructionTypeOptions}
                      />
                      <TextField name="constructionLocation" label="Location" placeholder="e.g. Gulshan, Dhaka" />
                      <TextField
                        name="constructionScope"
                        label="Approximate scope"
                        placeholder="New build, renovation, management only"
                      />
                    </>
                  )}
                </div>
              </details>}
              {error && <p role="alert">{error}</p>}
              <button type="submit">{status === "loading" ? "Sending…" : "Send enquiry"} <ArrowUpRight aria-hidden /></button>
            </fieldset>
            <Honeypot />
          </form>
        )}
        {(hours || address) && <div className={s.office}>
          {hours && <p><strong>Office hours</strong>{hours}</p>}
          {address && <p><strong>Office address</strong>{address}</p>}
        </div>}
      </div>
    </div>
  );
}
