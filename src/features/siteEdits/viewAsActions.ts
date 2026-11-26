"use server";

import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { canInspectClientPortals } from "@/features/ownerPortal/inspectionAccess";
import { recordAuditEvent } from "@/features/audit/repository";
import { userRepository } from "@/features/users/repository";
import { resolveOwnerContext } from "@/lib/ownerContext";
import { PORTAL_ROLES } from "@/config/roles";
import { VIEW_AS_COOKIE, VIEW_AS_SECONDS, createViewAsToken } from "@/lib/auth/viewAs";

/**
 * Visual editor → Client app: start looking at the client app as one client (read-only; see `lib/auth/viewAs.ts`). The cookie is
 * scoped to /portal and lasts two hours; the editor also clears it when the tab is closed.
 */
export async function startViewAs(clientUserId: string): Promise<{ ok?: true; error?: string }> {
  const actor = await getCurrentUser();
  if (!actor || actor.viewAs || !canInspectClientPortals(actor)) return { error: "You don't have permission to view the client app as a client." };

  const client = await userRepository.findById(clientUserId);
  if (!client || client.status !== "active" || !PORTAL_ROLES.includes(client.role) || !resolveOwnerContext(client)) {
    return { error: "That client has no active app account." };
  }

  (await cookies()).set(VIEW_AS_COOKIE, await createViewAsToken(client.id, actor.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/portal",
    maxAge: VIEW_AS_SECONDS,
  });
  await recordAuditEvent({ actorUserId: actor.id, action: "clientPortal.viewAs", entityType: "User", entityId: client.id });
  return { ok: true };
}

export async function stopViewAs(): Promise<{ ok: true }> {
  (await cookies()).set(VIEW_AS_COOKIE, "", { path: "/portal", maxAge: 0 });
  return { ok: true };
}
