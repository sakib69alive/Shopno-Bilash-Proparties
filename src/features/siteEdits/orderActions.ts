"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { recordAuditEvent } from "@/features/audit/repository";
import { projectContentRepository } from "@/features/projectContent/repository";
import { unitContentRepository } from "@/features/unitContent/repository";

export interface OrderItem {
  id: string;
  label: string;
  sub?: string;
}

async function requireContentUpdate() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role, "content.update")) throw new Error("Forbidden");
  return user;
}

/** Projects in the order the website shows them. */
export async function getProjectOrder(): Promise<OrderItem[]> {
  await requireContentUpdate();
  return (await projectContentRepository.list()).map((p) => ({ id: p.id, label: p.name, sub: p.slug }));
}

/** One project's properties in the order the website shows them. */
export async function getPropertyOrder(projectSlug: string): Promise<OrderItem[]> {
  await requireContentUpdate();
  return (await unitContentRepository.list())
    .filter((u) => u.projectSlug === projectSlug)
    .map((u) => ({ id: u.id, label: u.name, sub: [u.unitNumber, u.unitType, u.status].filter(Boolean).join(" · ") }));
}

/** The new order after a drag: `ids` is every item of the list, first to last. Only entries whose number changed are written. */
export async function saveProjectOrder(ids: string[]): Promise<{ error?: string }> {
  const user = await requireContentUpdate();
  const all = await projectContentRepository.list();
  if (!Array.isArray(ids) || ids.length !== all.length || new Set(ids).size !== ids.length || ids.some((id) => !all.some((p) => p.id === id))) {
    return { error: "The list changed in the meantime — reload the editor and try again." };
  }
  const current = new Map(all.map((p) => [p.id, p.sortOrder]));
  for (const [index, id] of ids.entries()) {
    const value = (index + 1) * 10;
    if (current.get(id) !== value) await projectContentRepository.update(id, { sortOrder: value });
  }
  await recordAuditEvent({ actorUserId: user.id, action: "content.project.reorder", entityType: "Project", entityId: ids[0] ?? "all", newValue: { order: ids } });
  revalidatePath("/projects");
  revalidatePath("/properties");
  revalidatePath("/sitemap");
  revalidatePath("/", "layout");
  return {};
}

export async function savePropertyOrder(projectSlug: string, ids: string[]): Promise<{ error?: string }> {
  const user = await requireContentUpdate();
  const mine = (await unitContentRepository.list()).filter((u) => u.projectSlug === projectSlug);
  if (!Array.isArray(ids) || ids.length !== mine.length || new Set(ids).size !== ids.length || ids.some((id) => !mine.some((u) => u.id === id))) {
    return { error: "The list changed in the meantime — reload the editor and try again." };
  }
  const current = new Map(mine.map((u) => [u.id, u.sortOrder]));
  for (const [index, id] of ids.entries()) {
    const value = (index + 1) * 10;
    if (current.get(id) !== value) await unitContentRepository.update(id, { sortOrder: value });
  }
  await recordAuditEvent({ actorUserId: user.id, action: "content.unit.reorder", entityType: "Unit", entityId: ids[0] ?? projectSlug, newValue: { project: projectSlug, order: ids } });
  revalidatePath("/properties");
  revalidatePath(`/projects/${projectSlug}`);
  revalidatePath("/", "layout");
  return {};
}
