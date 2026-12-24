import { createHmac } from "node:crypto";

/** Netlify's timer: asks the website whether the morning email is due. The website knows the hour the Admin chose and what was already sent. */
const dailySummary = async () => {
  const token = createHmac("sha256", process.env.AUTH_SECRET ?? "").update("daily-summary").digest("hex");
  const res = await fetch(`${process.env.URL}/api/cron/daily`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  console.log("morning email:", res.status, await res.text());
};

export default dailySummary;

// Hourly from 7:00 to 13:00 in Dhaka: the later runs try again if sending failed. Not all day, so the database can sleep.
export const config = { schedule: "0 1-7 * * *" };
