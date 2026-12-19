import { LegalDocument, LegalHeader } from "@/components/legal/LegalPageLayout";
import { renderRichText } from "@/lib/richText";
import type { PolicyRule } from "@/types/policyRule";

export function PolicyRules({ rules }: { rules: PolicyRule[] }) {
  const sections = rules.map((rule, i) => ({
    id: `rule-${rule.id}`,
    indexLabel: rule.title,
    heading: `${i + 1}. ${rule.title}`,
    content: renderRichText(rule.text),
  }));

  return (
    <LegalDocument
      header={<LegalHeader eyebrow="Legal" title="Company Policy"
        intro="How Shopno Bilash Properties handles bookings, payments, handover, partnerships and complaints in Bangladesh." />}
      sections={sections.length ? sections : [{
        id: "publication",
        heading: "Publication status",
        content: <p>This page will list the company&rsquo;s official policies once published. Check back soon, or contact us directly with any questions in the meantime.</p>,
      }]}
    />
  );
}
