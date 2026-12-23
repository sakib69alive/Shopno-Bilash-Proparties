import type { ReactNode } from "react";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import type { StudioLetterhead } from "@/lib/studio/types";
import { T } from "./T";

/** Fine wavy lines behind the letterhead: crisp from the PDF, muddy or lost on a photocopy. */
const WAVES = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='24' fill='none' stroke='#1f4a3d' stroke-width='.25' stroke-opacity='.35'>${[0, 4, 8, 12, 16, 20]
    .map((y) => `<path d='M0 ${y + 2}q30 -6 60 0t60 0'/><path d='M0 ${y + 2}q30 6 60 0t60 0'/>`)
    .join("")}</svg>`,
)}")`;

/**
 * Prints only the `.books-print` sheet: everything that neither holds it nor sits inside it is removed, and the boxes around it are
 * flattened so a long ledger flows over several pages. Naming the page margin boxes also replaces the browser's own date and title.
 */
const printCss = (owner: string, code: string) => `
@media print {
  @page {
    size: A4 landscape;
    margin: 10mm 10mm 12mm;
    @top-left { content: ""; }
    @top-center { content: ""; }
    @top-right { content: ""; }
    @bottom-left { content: ${JSON.stringify(`${owner} · Confidential`)}; font-size: 7pt; color: #555; }
    @bottom-center { content: ${JSON.stringify(code)}; font-size: 7pt; color: #555; }
    @bottom-right { content: "Page " counter(page) " / " counter(pages); font-size: 7pt; color: #555; }
  }
  html, body { background: #fff !important; }
  body *:not(:has(.books-print)):not(.books-print):not(.books-print *) { display: none !important; }
  body :has(.books-print) { display: block !important; margin: 0 !important; padding: 0 !important; min-height: 0 !important; max-width: none !important; }
  .books-print { border: 0 !important; box-shadow: none !important; font-size: 13px; }
  .books-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .books-print table { font-size: 12px !important; }
  .books-print tr { break-inside: avoid; }
  .books-head { background-image: ${WAVES}; }
}`;

/** A rule made of 3pt lettering. It reads under a magnifier in the original and smears into a grey line when copied. */
function Microline({ text }: { text: string }) {
  return (
    <p aria-hidden className="text-accent hidden overflow-hidden whitespace-nowrap print:block" style={{ fontSize: "3pt", lineHeight: 1.6, letterSpacing: "0.04em" }}>
      {`${text} • `.repeat(30)}
    </p>
  );
}

/** Company letterhead above the report, signature lines below it on paper. Details come from Settings → Company. */
export function ReportSheet({ company, title, period, printedOn, code, children }: { company: StudioLetterhead; title: ReactNode; period: ReactNode; printedOn: string; code: string; children: ReactNode }) {
  const contact = [
    { icon: MapPin, value: company.address },
    { icon: Phone, value: company.phone },
    { icon: Mail, value: company.email },
    { icon: Globe, value: company.website },
  ].filter((c) => c.value);
  const logo = company.logo || "/brand/sb-icon.png";
  const micro = `${company.name.toUpperCase()} • ORIGINAL • ${code}`;
  return (
    <section className="books-print border-border bg-surface-raised rounded-xl border shadow-sm">
      <style>{printCss(company.name, code)}</style>
      {/* Fixed, so it repeats in the middle of every printed page. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- print only */}
      <img src={logo} alt="" aria-hidden className="pointer-events-none fixed top-1/2 left-1/2 z-10 hidden h-[110mm] w-auto -translate-x-1/2 -translate-y-1/2 opacity-[0.06] print:block" />
      <div className="books-head border-accent flex flex-wrap items-center justify-between gap-4 border-b-2 px-6 py-5 print:flex-nowrap print:px-0 print:pt-0 print:pb-3">
        <div className="flex min-w-0 items-center gap-4">
          {company.logoMode !== "name" && (
            // eslint-disable-next-line @next/next/no-img-element -- must be loaded and sized before the print dialog opens
            <img src={logo} alt="" className="h-16 w-auto shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-serif-display text-fg text-2xl leading-tight">{company.name}</p>
            <p className="text-accent mt-0.5 text-[10px] font-semibold tracking-[0.3em] uppercase">Real estate · Construction</p>
            <ul className="text-fg-muted mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
              {contact.map(({ icon: Icon, value }) => (
                <li key={value} className="flex items-center gap-1">
                  <Icon aria-hidden className="size-3 shrink-0" />
                  {value}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="ml-auto text-right">
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="text-fg-muted mt-0.5 text-sm">{period}</p>
        </div>
      </div>
      <Microline text={micro} />
      <div className="p-6 print:px-0 print:py-3">{children}</div>
      <div className="hidden px-1 pt-14 pb-2 text-xs print:block">
        <div className="flex justify-between gap-10">
          {[{ en: "Prepared by", bn: "প্রস্তুতকারী" }, { en: "Checked by", bn: "যাচাইকারী" }, { en: "Approved by", bn: "অনুমোদনকারী" }].map((s) => (
            <span key={s.en} className="border-fg w-44 border-t pt-1 text-center"><T {...s} /></span>
          ))}
        </div>
        <div className="mt-4">
          <Microline text={micro} />
        </div>
        <p className="text-fg-subtle mt-1 flex justify-between text-[9px]">
          <span><T en="All amounts are in Bangladeshi Taka (BDT)." bn="সকল অঙ্ক বাংলাদেশি টাকায়।" /></span>
          <span><T en="Verification no." bn="যাচাই নম্বর" />: <strong className="text-fg">{code}</strong></span>
          <span><T en="Printed on" bn="প্রিন্টের তারিখ" />: {printedOn}</span>
        </p>
      </div>
    </section>
  );
}
