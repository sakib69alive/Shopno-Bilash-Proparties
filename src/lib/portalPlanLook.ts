export const PORTAL_PLAN_LOOKS = ["cream", "blue", "grid", "monochrome"] as const;

export type PortalPlanLook = (typeof PORTAL_PLAN_LOOKS)[number];

export function isPortalPlanLook(value: unknown): value is PortalPlanLook {
  return PORTAL_PLAN_LOOKS.some((look) => look === value);
}

export const MONOCHROME_PLAN_FILTER = "grayscale(1) invert(1) contrast(1.2)";

export const MONOCHROME_PLAN_OPTION = {
  value: "monochrome",
  title: "Black & White",
  note: "White walls and plan lines on a solid black background.",
  swatch: "bg-black [background-image:linear-gradient(white,white),linear-gradient(white,white)] [background-size:18px_1px,1px_12px] bg-center bg-no-repeat",
} as const;
