import type { Metadata } from "next";
import { PolicyRules } from "@/components/policy/PolicyRules";
import { listPolicyRulesOrdered } from "@/features/policyRules/repository";

export const metadata: Metadata = {
  title: "Company Policy",
  description: "Shopno Bilash Properties' official company policies.",
  alternates: { canonical: "/policy" },
};

export default async function PolicyPage() {
  const rules = await listPolicyRulesOrdered();

  return <PolicyRules rules={rules} />;
}
