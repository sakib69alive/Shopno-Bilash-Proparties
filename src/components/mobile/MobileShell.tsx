"use client";

import type { RouteTitleData } from "@/lib/routeTitles";
import type { CompanySettings } from "@/types/settings";
import { MenuSheet } from "./MenuSheet";
import { TopBar } from "./TopBar";

/** The phone chrome — top bar and the full-screen Menu (no bottom tab bar since the Dec 2026 dark redesign: navigation lives behind the top bar's Menu button) — mounted once by the public layout. All of it is hidden from `lg` up, where `Header` takes over. */
export function MobileShell({
  settings,
  routeTitleData,
}: {
  settings: CompanySettings | null;
  routeTitleData: RouteTitleData;
}) {
  return (
    <>
      <TopBar settings={settings} routeTitleData={routeTitleData} />
      <MenuSheet />
    </>
  );
}
