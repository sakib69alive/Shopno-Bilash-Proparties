"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { B3dData } from "@/lib/buildingModel/types";
import { BuildingShapeSetup } from "./BuildingShapeSetup";

// three.js is only needed here, and only in the browser.
const Building3D = dynamic(() => import("./Building3D").then((m) => m.Building3D), {
  ssr: false,
  loading: () => <div className="text-fg-muted grid h-[30rem] place-items-center rounded-3xl border border-dashed text-sm">Loading the 3D building…</div>,
});

export function BuildingExplorer({ data, canEdit }: { data: B3dData; canEdit: boolean }) {
  const router = useRouter();
  const needsShape = data.plans.length > 0 && !data.plans.some((p) => p.slab);
  const [tab, setTab] = useState<"explore" | "setup">(needsShape && canEdit ? "setup" : "explore");
  const [version, setVersion] = useState(0);

  return (
    <div className="flex flex-col gap-4">
      {canEdit && (
        <div className="bg-surface-raised border-border flex w-fit gap-1 rounded-full border p-1 text-sm font-medium" role="tablist">
          {([["explore", "Explore the building"], ["setup", "Set up the shape"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn("rounded-full px-4 py-2", tab === id ? "bg-bg text-fg shadow-sm" : "text-fg-muted")}>{label}</button>
          ))}
        </div>
      )}
      {tab === "setup" && canEdit ? (
        <>
          {needsShape && <p className="bg-warning-soft text-warning rounded-xl p-3 text-sm">The 3D building doesn&rsquo;t know its shape yet. Check the outline below, tick any courtyard, and save — takes a minute, once.</p>}
          <BuildingShapeSetup data={data} onSaved={() => { setVersion((v) => v + 1); router.refresh(); }} />
        </>
      ) : (
        <Building3D key={version} data={data} unitHref={(id) => `/admin/properties/${id}`} />
      )}
    </div>
  );
}
