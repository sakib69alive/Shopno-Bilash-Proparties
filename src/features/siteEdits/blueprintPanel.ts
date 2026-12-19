"use server";

import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { projectContentRepository } from "@/features/projectContent/repository";
import { BLUEPRINT_KIND_LABEL, BLUEPRINT_KIND_ORDER, type BlueprintKind } from "@/content/projects";

export interface BlueprintPanelData {
  projectId: string;
  projectName: string;
  /** The whole "Building blueprints" section is hidden on the public page. */
  sectionHidden: boolean;
  /** Only the Enlarge button is hidden. */
  zoomHidden: boolean;
  slots: { kind: BlueprintKind; label: string; hidden: boolean; src: string | null }[];
}

/** Visual editor → click a blueprint on a project page: what that project shows now, one row per garage / floor / roof slot. */
export async function getBlueprintPanel(projectId: string): Promise<BlueprintPanelData | { error: string }> {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "content.update")) return { error: "You don't have permission to change blueprints." };
  const project = await projectContentRepository.findById(projectId);
  if (!project) return { error: "This project no longer exists." };

  return {
    projectId: project.id,
    projectName: project.name,
    sectionHidden: !!project.blueprintsHidden,
    zoomHidden: !!project.blueprintZoomHidden,
    slots: BLUEPRINT_KIND_ORDER.map((kind) => {
      const found = project.blueprints?.find((b) => b.kind === kind);
      return { kind, label: found?.label ?? BLUEPRINT_KIND_LABEL[kind], hidden: !!found?.hidden, src: found?.image?.src ?? null };
    }),
  };
}
