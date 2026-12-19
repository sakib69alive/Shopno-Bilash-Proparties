"use client";

import { useState } from "react";
import styles from "./ContactDesktop.module.css";
import { contactPaths } from "@/content/contact";

import { EnquiryForm } from "./EnquiryForm";
import { EnquiryTypeSelector } from "./EnquiryTypeSelector";

export interface EnquiryContext {
  projectName?: string;
  unitName?: string;
  enquiryType?: string;
}

export interface EnquiryProjectOption {
  name: string;
  projectType: string;
}

/**
 * Combines the enquiry-type selector and the smart form into one component
 * since they share state: picking a type both highlights the selector and
 * reveals that type's extra fields (brief §4/§5). Project/Unit context
 * arriving via the URL (from a Project or Unit page's "Enquire" CTA) is
 * shown above the form and submitted as hidden fields, ready for a future
 * CRM to read.
 */
export function ContactExperience({
  context,
  projects,
}: {
  context: EnquiryContext;
  projects: EnquiryProjectOption[];
}) {
  const [selected, setSelected] = useState(contactPaths.find((path) => path.value === context.enquiryType)?.value ?? "general");

  return (
    <section aria-labelledby="contact-form-title" className={styles.panel}>
      <h2 id="contact-form-title" className="font-serif-display mb-6 text-5xl text-accent">Your enquiry</h2>
      <EnquiryTypeSelector selected={selected} onSelect={setSelected} preSelected={contactPaths.some((path) => path.value === context.enquiryType)} />
      <EnquiryForm type={selected} context={context} projects={projects} />
    </section>
  );
}
