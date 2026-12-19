import { redirect } from "next/navigation";

// The standalone Construction overview was retired; per-project progress lives
// on each project's own page, so old links/bookmarks go to Projects.
export default function ConstructionPage() {
  redirect("/projects");
}
