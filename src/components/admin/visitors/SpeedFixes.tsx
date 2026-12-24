import { T } from "@/components/admin/accounting/T";
import type { SpeedMetricKey, SpeedRating, SpeedSpot } from "@/features/visitors/speed";
import { formatMetric, SPEED_METRICS } from "@/features/visitors/speed";

/** What to do about each speed number, in plain words. Keep in step with how the public site is built and hosted. */
const FIXES: Record<SpeedMetricKey, [string, string][]> = {
  LCP: [
    ["Upload smaller photos: WebP, at most 2000px wide, under 300 KB.", "ছবি ছোট করে upload করুন: WebP, চওড়া সর্বোচ্চ ২০০০px, ৩০০ KB-র নিচে।"],
    ["If one page is slow, replace its top photo first.", "কোনো একটা পাতা ধীর হলে আগে তার উপরের বড় ছবিটা বদলান।"],
  ],
  INP: [
    ["Open the page listed here on a cheap phone and tap the buttons to find the one that hangs.", "নিচে লেখা পাতাটা সাধারণ একটা phone-এ খুলে button চেপে দেখুন কোনটা আটকায়।"],
    ["If it is a floor plan, make the SVG lighter (Blueprint AI page has a checker) or upload it as a smaller image.", "আটকানোটা floor plan হলে SVG হালকা করুন (Blueprint AI পাতায় checker আছে) অথবা ছোট ছবি হিসেবে দিন।"],
    ["If it still hangs, give a developer the page address and the button name.", "তবুও আটকালে developer-কে পাতার ঠিকানা আর button-এর নাম দিন।"],
  ],
  CLS: [
    ["If things jump after adding a photo or notice, remove it and add it again with a properly sized image.", "নতুন ছবি বা notice দেওয়ার পর লাফালাফি হলে সেটা সরিয়ে ঠিক মাপের ছবি দিন।"],
    ["Otherwise a developer should reserve space for whatever loads late.", "না হলে developer-কে বলুন দেরিতে আসা জিনিসের জন্য আগে থেকে জায়গা রাখতে।"],
  ],
  FCP: [
    ["This usually improves together with 'Server answers', so fix that first.", "সাধারণত 'Server answers' ভালো হলে এটাও ভালো হয়, তাই আগে ওটা দেখুন।"],
    ["If only this is slow, ask a developer to check fonts and styles loaded before the page shows.", "শুধু এটাই ধীর হলে developer-কে font আর style loading দেখতে বলুন।"],
  ],
  TTFB: [
    ["The first visit after a quiet spell is slow: the free database sleeps after 5 minutes. A few slow ones are normal.", "অনেকক্ষণ কেউ না এলে প্রথম visit ধীর হয়: বিনামূল্যের database ৫ মিনিট পর ঘুমায়। দু-একটা ধীর হওয়া স্বাভাবিক।"],
    ["If it stays slow with many visitors, a paid database plan stops the sleeping. The server is in the USA; moving it needs a higher hosting plan.", "অনেক visitor থাকার পরও ধীর থাকলে database-এর paid plan নিলে ঘুমানো বন্ধ করা যায়। Server আমেরিকায়; সরাতে হলে বড় hosting plan লাগে।"],
  ],
};

const ORDER: Record<SpeedRating, number> = { poor: 0, "needs-work": 1, good: 2, none: 3 };

export function SpeedFixes({ ratings, spots, visits }: { ratings: Record<SpeedMetricKey, SpeedRating>; spots: Record<SpeedMetricKey, SpeedSpot[]>; visits: number }) {
  const bad = SPEED_METRICS.filter((m) => ratings[m.key] === "poor" || ratings[m.key] === "needs-work").sort((a, b) => ORDER[ratings[a.key]] - ORDER[ratings[b.key]]);
  const fine = SPEED_METRICS.filter((m) => !bad.includes(m));

  const steps = (key: SpeedMetricKey) => (
    <ul className="text-body-sm text-fg-muted list-disc space-y-1 pl-5">
      {FIXES[key].map(([en, bn]) => (
        <li key={en}><T en={en} bn={bn} /></li>
      ))}
    </ul>
  );

  return (
    <section className="border-border bg-surface-raised flex flex-col gap-4 rounded-lg border p-4">
      <h2 className="text-h4"><T en="What to do" bn="কী করবেন" /></h2>
      {visits < 30 && (
        <p className="border-border bg-surface text-body-sm rounded-lg border p-3">
          <T
            en={`Only ${visits} visits have been measured. One or two slow taps can turn the result red, so wait for more visits before paying for anything.`}
            bn={`মাত্র ${visits}টা visit মাপা হয়েছে। এক-দুটো ধীর tap-ই ফল লাল করে দিতে পারে, তাই আরও visit জমার আগে টাকা খরচ করবেন না।`}
          />
        </p>
      )}
      {bad.length === 0 && <p className="text-body-sm text-fg-muted"><T en="Nothing needs fixing now." bn="এখন কিছু ঠিক করার দরকার নেই।" /></p>}
      {bad.map((m) => (
        <div key={m.key} className="border-border flex flex-col gap-2 border-t pt-3">
          <h3 className="font-medium">
            {m.label} <span className={ratings[m.key] === "poor" ? "text-error" : "text-warning"}>· {ratings[m.key] === "poor" ? "Slow" : "Needs work"}</span>
          </h3>
          {spots[m.key].length > 0 && (
            <p className="text-body-sm break-all">
              <T en="Slowest here:" bn="সবচেয়ে ধীর:" />{" "}
              {spots[m.key].map((s) => `${s.path} (${formatMetric(m.key, s.value)})`).join(", ")}
            </p>
          )}
          {steps(m.key)}
        </div>
      ))}
      {fine.length > 0 && (
        <details className="border-border border-t pt-3">
          <summary className="text-body-sm cursor-pointer font-medium"><T en="Tips for the others, if they turn slow" bn="বাকিগুলো কখনো ধীর হলে কী করবেন" /></summary>
          {fine.map((m) => (
            <div key={m.key} className="mt-3 flex flex-col gap-1">
              <h3 className="font-medium">{m.label}</h3>
              {steps(m.key)}
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
