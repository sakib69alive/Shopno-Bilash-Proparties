/**
 * Shopno Bilash Properties' official company policy — the real wording, not demo data.
 *
 * These rules are written into the database once (see `listPolicyRulesOrdered`) so the admin can edit them,
 * and the "Remove demo data" tool never touches company policy (see `src/lib/demoData.ts`).
 * Text uses the lightweight markup of `renderRichText`: `**bold**`, lines starting with `- ` are bullets,
 * a blank line starts a new paragraph. Have the company's legal adviser review before relying on it.
 */

export interface DefaultPolicyRule {
  title: string;
  text: string;
}

export const DEFAULT_POLICY_RULES: DefaultPolicyRule[] = [
  {
    title: "Our Commitment",
    text: `Shopno Bilash Properties develops and sells residential and commercial property with honesty, transparency and respect for every client and landowner. We tell you what we know, we put agreements in writing, and we keep the promises we make.

This policy applies to everyone who deals with the company: buyers, prospective buyers, landowners, partners and staff.`,
  },
  {
    title: "Pricing and Transparency",
    text: `All prices, sizes and specifications are given in writing before you commit.

- Prices are quoted in Bangladeshi Taka (BDT) and are fixed in your sales agreement.
- The agreement states the unit size, floor, facing, parking (if any) and every charge that applies.
- Registration cost, stamp duty, utility connection fees and similar government or service charges are **not** included in the price unless the agreement says so.
- Brochure images and models are illustrative. The signed agreement and approved specification are what bind the company.`,
  },
  {
    title: "Booking and Payment",
    text: `A unit is reserved only when the booking money is received and a receipt is issued.

- Booking money and every installment must be paid on or before the agreed date.
- Payment is accepted by bank transfer, bank draft, pay order or cheque in the company's name, or other methods the company confirms in writing.
- **Do not pay cash or transfer money to any personal account.** Always collect an official, numbered receipt for every payment.
- Your installment schedule, and what you have paid so far, is available to you at any time on request.
- Delayed payments may attract a late charge as set out in your agreement. Please contact us before a due date if you expect difficulty and we will try to find a fair arrangement.`,
  },
  {
    title: "Cancellations and Refunds",
    text: `We understand that circumstances change. If you wish to cancel a booking or sale, you must tell us in writing.

- The refund, if any, and any deduction for administrative costs follow the terms of your signed agreement.
- Refunds are made by cheque or bank transfer to the buyer's own account, normally within the period stated in the agreement after the cancellation is accepted and the unit is released.
- If the company cancels because a project cannot proceed, all money paid for that unit is returned in full.
- Cancellation is not available on a unit that has already been registered in your name.`,
  },
  {
    title: "Construction Quality and Timeline",
    text: `We build to the approved design and the specification stated in your agreement, in line with applicable building rules and approvals.

- A target handover date is stated in your agreement. Delays caused by approvals, weather, supply problems or other events outside our control will be communicated to you promptly and honestly.
- We will not substitute materials with lower-quality alternatives. Any change of equal or better quality will be informed to the clients.
- Construction progress is shared with clients through the client app and site updates.`,
  },
  {
    title: "Handover and Registration",
    text: `Handover happens when the unit is complete and your dues, as per the agreement, are cleared.

- Before handover you are welcome to inspect the unit. Any defect you notice will be recorded and corrected.
- Registration of the unit is carried out with the company's assistance once the required payments and documents are complete. Government fees are paid by the buyer.
- Utility connections, service charge and common-area maintenance arrangements are explained to you before you move in.
- Defects in construction that appear within the defect-liability period stated in your agreement will be repaired at the company's cost.`,
  },
  {
    title: "Landowner Partnerships",
    text: `Many of our projects are built with landowners as partners. We deal with them openly and fairly.

- Every landowner agreement is in writing and states the landowner's share of the units and/or money, the project timeline and each party's responsibilities.
- We verify land ownership documents before starting a project and ask landowners to provide complete, genuine documents.
- Landowners receive their agreed share on the agreed schedule, and can ask for a progress update at any time.`,
  },
  {
    title: "Legal Documents and Ownership",
    text: `We only sell what we are legally entitled to sell.

- Land title, approvals and permissions for each project are available for inspection by serious buyers and their lawyers on request.
- We encourage every buyer to have the agreement reviewed by their own lawyer before signing.
- Clients are given copies of every document they sign, and their documents are stored safely and kept confidential.`,
  },
  {
    title: "Privacy and Confidentiality",
    text: `We collect only the information we need to serve you, such as your name, contact details, national ID and payment records.

- Your information is used for your booking, payments, handover and communication about your property.
- We do not sell your personal information. We share it only with people who need it to deliver the service (for example banks, registration offices, or professionals working for us), or when the law requires it.
- Our website's Privacy Policy explains how information on the website itself is handled.`,
  },
  {
    title: "Communication",
    text: `We will reach you by phone, WhatsApp, SMS, email or through the client app on the contact details you gave us. Please keep them up to date.

- Important notices, such as payment reminders and handover dates, are also sent in writing.
- We aim to reply to every enquiry within one working day.
- Our staff will never ask you for a password, PIN or one-time code.`,
  },
  {
    title: "Conduct and Anti-Corruption",
    text: `We expect honest dealing from everyone, and we hold ourselves to it.

- Our staff must not accept gifts, commission or any payment from clients, contractors or suppliers for personal benefit.
- We do not pay or accept bribes. We do not make false claims in advertising, and we do not pressure anyone into buying.
- If you believe any employee or representative has acted improperly, tell us. Complaints are taken seriously and handled without any penalty to the person who raised them.`,
  },
  {
    title: "Complaints and Disputes",
    text: `If something goes wrong, please contact us first. Most issues are solved quickly through a conversation.

- Raise your complaint with our office by phone, email or in writing.
- We acknowledge a complaint promptly and give you a considered written answer as soon as we can.
- If it cannot be settled between us, the matter will be dealt with as provided in your agreement and under the laws of Bangladesh.`,
  },
  {
    title: "Changes to This Policy",
    text: `We may update this policy from time to time to reflect how we work or changes in the law. The current version is always the one on this page.

A change in policy does not alter the terms of an agreement you have already signed.`,
  },
];
