import { AdminText } from "../AdminLanguage";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function BlueprintAiTabs({ active }: { active: "prompts" | "control" | "distribution" | "designer" | "covers" }) {
  const tabs = [
    { key: "prompts", label: "Prompts & checker", href: "/admin/settings/blueprint-ai" },
    { key: "covers", label: "Project covers", href: "/admin/settings/blueprint-ai/covers" },
    { key: "control", label: "Control panel", href: "/admin/settings/blueprint-ai/control" },
    { key: "distribution", label: "Distribution", href: "/admin/settings/blueprint-ai/distribution" },
    { key: "designer", label: "Floor plan designer", href: "/admin/settings/blueprint-ai/designer" },
  ] as const;
  return (
    <nav aria-label="Blueprint AI" className="bg-surface border-border inline-flex w-fit max-w-full flex-wrap gap-1 rounded-2xl border p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={cn("text-body-sm rounded-full px-4 py-2 font-semibold transition-colors", t.key === active ? "bg-accent text-accent-foreground" : "text-fg-muted hover:text-fg")}
        >
          <AdminText>{t.label}</AdminText>
        </Link>
      ))}
    </nav>
  );
}
