"use client";

import { useState } from "react";
import { Briefcase, Building2 } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { OwnerLoginFlow } from "@/components/auth/OwnerLoginFlow";
import { UiText } from "@/components/ui/UiLanguage";
import { cn } from "@/lib/utils";

const ITEMS = [
  { value: "owner", label: "Property Owner", icon: Building2 },
  { value: "staff", label: "Staff", icon: Briefcase },
];

/** One shared entry point (`/login`), two credential types — phone+PIN for owners/shareholders/landowners, email+password for staff. The post-auth redirect (`lib/auth/actions.ts` / `lib/auth/ownerActions.ts`) sends each to the right area by role. */
export function AuthTabs() {
  const [tab, setTab] = useState("owner");

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Sign-in method" className="grid grid-cols-2 gap-1 rounded-xl border border-[#e9e0ca] bg-[#f4eddd] p-1">
        {ITEMS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "focus-visible:outline-accent flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
              tab === value ? "bg-accent text-accent-foreground" : "text-fg-muted hover:bg-[#fffcf5] hover:text-fg",
            )}
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            <span><UiText>{label}</UiText></span>
          </button>
        ))}
      </div>
      {tab === "owner" ? <OwnerLoginFlow /> : <LoginForm />}
    </div>
  );
}
