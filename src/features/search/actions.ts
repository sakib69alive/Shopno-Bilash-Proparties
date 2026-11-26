"use server";

import { getCurrentUser } from "@/lib/auth";
import { STAFF_ROLES } from "@/config/roles";
import { searchAdmin, type SearchResult } from "@/features/search";

export async function runAdminSearch(query: string): Promise<SearchResult[]> {
  const user = await getCurrentUser();
  // Staff only: client roles (customer / shareholder / landowner) hold a few `*.view` permissions for their own portal, and this
  // search would otherwise hand them every project, flat, document and shareholder in the company.
  if (!user || !STAFF_ROLES.includes(user.role)) return [];
  return searchAdmin(user, query);
}
