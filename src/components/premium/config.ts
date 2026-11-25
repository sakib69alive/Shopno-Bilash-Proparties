import { Bebas_Neue } from "next/font/google";

/**
 * The current projects and listings are demo data with placeholder photos,
 * so the public pages draw flat architectural artwork (see ArtTile) instead.
 * Set this to true once real photography is uploaded to show cover images.
 */
export const SHOW_COVER_PHOTOS = true;

/** Condensed display face for big numerals (areas, counts). */
export const numerals = Bebas_Neue({ subsets: ["latin"], weight: "400", display: "swap" });
