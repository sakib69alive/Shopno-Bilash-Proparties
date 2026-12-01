import { createPrismaRepository } from "@/lib/prismaRepository";
import type { Repository } from "@/lib/repository";
import type { PolicyRule } from "@/types/policyRule";
import { DEFAULT_POLICY_RULES } from "@/content/companyPolicy";

/** Admin-owned "Company Policy" rules, shown on the public /policy page. */
export const policyRuleRepository: Repository<PolicyRule> = createPrismaRepository<PolicyRule>("policyRule");

let seeding: Promise<void> | null = null;

/**
 * The company's real policy (src/content/companyPolicy.ts) is written to the database the first time the list is empty,
 * so it is editable in admin. "Remove demo data" never clears policy rules, so it stays after a demo wipe.
 */
async function seedDefaultPolicyRules(): Promise<void> {
  const base = Date.now() - DEFAULT_POLICY_RULES.length * 1000;
  for (const [i, rule] of DEFAULT_POLICY_RULES.entries()) {
    const at = new Date(base + i * 1000).toISOString();
    try {
      await policyRuleRepository.create({
        id: `company-policy-${String(i + 1).padStart(2, "0")}`,
        title: rule.title,
        text: rule.text,
        createdAt: at,
        updatedAt: at,
        createdBy: "system",
      });
    } catch {
      // Another request seeded it at the same moment — fine.
    }
  }
}

/** Creation order (oldest first) — the order both the admin list and the public page read entries in, same reasoning as `listMilestonesSorted`. */
export async function listPolicyRulesOrdered(): Promise<PolicyRule[]> {
  let rows = await policyRuleRepository.list();
  if (rows.length === 0) {
    seeding ??= seedDefaultPolicyRules().finally(() => {
      seeding = null;
    });
    await seeding;
    rows = await policyRuleRepository.list();
  }
  return [...rows].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
