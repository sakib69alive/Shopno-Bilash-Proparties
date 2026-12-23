import { createHmac } from "node:crypto";

/** Netlify's timer: asks the website to email the morning summary. */
const dailySummary = async () => {
  const token = createHmac("sha256", process.env.AUTH_SECRET ?? "").update("daily-summary").digest("hex");
  const res = await fetch(`${process.env.URL}/api/cron/daily`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  console.log("daily summary:", res.status, await res.text());
};

export default dailySummary;

// 03:00 UTC is 9:00 in the morning in Dhaka.
export const config = { schedule: "0 3 * * *" };
