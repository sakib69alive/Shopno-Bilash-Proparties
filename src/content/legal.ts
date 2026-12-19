/** Default English copy for the public legal pages and CMS. */

export interface LegalSection {
  heading: string;
  body: string[];
  list?: string[];
}

export interface LegalPage {
  eyebrow: string;
  title: string;
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
}

/** One of the four fixed legal-page slugs — the set itself isn't editable (you can't add or delete a "Privacy Policy"), only each page's own copy is. */
export type PageContentId = "privacy" | "terms" | "disclaimer" | "cookies";

export interface PageContent extends LegalPage {
  id: PageContentId;
}

export const privacyPolicy: LegalPage = {
  eyebrow: "Legal",
  title: "Privacy Policy",
  lastUpdated: "16 December 2026",
  intro: "Shopno Bilash Properties Ltd. handles personal information when you browse this site, contact us or use the client portal. This notice explains what happens to that information and how to reach us about it.",
  sections: [
    {
      heading: "Enquiries and follow-up",
      body: [
        "When you send an enquiry, we record your name, contact details, message and any details you supply about a property, plot, budget, preferred visit or partnership. We keep the enquiry in our customer records with its source, date and follow-up status.",
        "We use these details to answer your questions, arrange visits and discuss the project or service you requested. Required fields help us route your request and reply. You can browse listings without sending an enquiry. An enquiry does not sign you up for unrelated marketing."
      ]
    },
    {
      heading: "Client accounts and notifications",
      body: [
        "To manage portal installation prompts and understand use of the app, we record events such as a portal visit, installation, opening the installed app, dismissal or opting out. Records include the account, a device identifier, browser, platform and event date.",
        "If you have a client account, we use account and property identifiers to show the records linked to you. Depending on your relationship with us, these may include agreements, instalments, receipts, documents and service requests.",
        "If you allow notifications, we store your browser’s push subscription details so updates can reach that device. You can withdraw permission in your browser settings. On a shared device, sign out after use and consider disabling notification previews."
      ]
    },
    {
      heading: "Browsing and security",
      body: [
        "Our servers and hosting providers receive technical information such as your IP address, browser details and the pages requested. We use this information to deliver the site and investigate errors or misuse. We also use contact identifiers and attempt records to limit repeated submissions and sign-in attempts.",
        "Your browser can remember recent searches, saved properties and preferences. The Cookie Policy explains what is stored and how to clear it."
      ]
    },
    {
      heading: "Reasons for processing",
      body: [
        "We use information for the purposes described here, including responding to requests, carrying out agreements, protecting accounts and meeting legal obligations. Where consent is required, we seek it for the relevant purpose. You may withdraw that consent without affecting earlier lawful processing."
      ]
    },
    {
      heading: "Access and sharing",
      body: [
        "Staff handling your enquiry or account and providers supporting hosting, storage, communications and technical support may process relevant information. A transaction may also require disclosure to banks, professional advisers, registration offices or other authorities where authorised or required by law.",
        "External images and maps may connect your browser to another provider, which can receive your IP address and request details. If you use WhatsApp or a social link, that service handles your activity under its own policy. Providers may process information outside Bangladesh. Applicable transfer requirements still apply."
      ]
    },
    {
      heading: "Retention and protection",
      body: [
        "We keep enquiry information for follow-up and any resulting transaction. Our policy is to delete or anonymise records when they are no longer needed for those purposes or for accounting, legal, security or dispute obligations. Transaction records may need to be kept longer than an unanswered enquiry.",
        "Please use the public form only for initial details. Do not include identity documents, bank credentials, passwords or one-time codes. Ask our team how to provide any necessary documents."
      ]
    },
    {
      heading: "Your choices and requests",
      body: [
        "Use Enquire and select General Enquiry. Start your message with “Privacy request” and describe the information involved. You can request access, correction, completion, a copy or deletion, object to a use, or ask us to stop optional communications. We may need to verify your identity before disclosing or changing records.",
        "We will assess your request under applicable law and explain any limits, including records we must retain. You can raise a concern with the relevant authority. We will update this notice when our practices change."
      ]
    }
  ]
};

export const cookiePolicy: LegalPage = {
  eyebrow: "Legal",
  title: "Cookie Policy",
  lastUpdated: "16 December 2026",
  intro: "This notice explains how Shopno Bilash Properties Ltd. uses cookies and browser storage on the public website and in the client portal. You can browse public listings without signing in.",
  sections: [
    {
      heading: "Cookies and browser storage",
      body: [
        "Cookies are small values your browser sends with matching website requests. Local storage keeps values in the browser for the site to read on later visits. Clearing local storage does not erase messages already sent to us."
      ]
    },
    {
      heading: "Sign-in and property selection",
      body: [
        "The sbp_session cookie keeps you signed in. A standard session lasts up to seven days. Sign-in through a personal portal access link can set a session for up to 365 days. Signing out clears the session cookie from that browser.",
        "The sb_home_flat cookie remembers which unit to show in the portal for up to 365 days. It does not grant access to the account."
      ]
    },
    {
      heading: "Searches and saved properties",
      body: [
        "The public site uses local storage for the following features. These values have no scheduled expiry and can remain until replaced, removed or cleared."
      ],
      list: [
        "sbp-recent-searches remembers up to five recent search terms. Use the search panel to clear them.",
        "sbp-saved-properties remembers the identifiers of properties you save. Remove a property from Saved to take it off the list.",
        "sbp-cookie-notice-dismissed remembers that you closed the notice. Closing it does not give permission for advertising."
      ]
    },
    {
      heading: "Visit statistics",
      body: [
        "To understand how people find us, each public page view sends an anonymous record to our own server: the page, a random browser identifier (sbp-visitor in local storage), a per-visit identifier (sbp-visit in session storage), whether the visit came from a search engine, social media, a link, one of our printed QR codes or was typed directly, the device type and browser, and the approximate country and city our hosting provider derives from the connection. We do not store your IP address, and these records are not shared with third parties."
      ]
    },
    {
      heading: "Portal preferences",
      body: [
        "The portal stores a device identifier and event markers in your browser. It sends the identifier with installation-related events to our server, where those events are linked to your signed-in account. Clearing local storage does not remove those server records.",
        "The portal may remember plan orientation and whether you dismissed installation or notification prompts. Browser notification permission is separate. You can change it in the site permissions for your browser."
      ]
    },
    {
      heading: "External services",
      body: [
        "The public site does not currently set advertising cookies or use third-party analytics scripts. External media and linked services may apply their own storage policies. Review their notices when you use them."
      ]
    },
    {
      heading: "Managing your settings",
      body: [
        "Use your browser’s privacy settings to view, block or clear cookies and site data for this site. Blocking cookies may prevent sign-in. Clearing storage can remove your shortlist, recent searches and preferences on that device. Repeat these steps in each browser you use.",
        "For questions about these technologies, use General Enquiry on the Enquire page. See the Privacy Policy for how we handle personal information."
      ]
    }
  ]
};

export const termsAndConditions: LegalPage = {
  eyebrow: "Legal",
  title: "Terms & Conditions",
  lastUpdated: "16 December 2026",
  intro: "These terms cover use of the Shopno Bilash Properties Ltd. website and client portal. A sale, allotment, joint venture or other transaction has its own documents and legal requirements.",
  sections: [
    {
      heading: "Using the site",
      body: [
        "You may browse projects, compare properties, save listings and contact us for legitimate enquiries. Provide accurate details and use another person’s information only with authority. If you represent a business or landowner, explain your role."
      ]
    },
    {
      heading: "Enquiries and bookings",
      body: [
        "Sending a form, saving a property, arranging a visit or receiving an automated acknowledgement does not reserve a unit, fix a price or create a partnership. Ask for written confirmation of availability, the booking procedure and any conditions before paying.",
        "Read the Property Disclaimer alongside the relevant listing. If two documents appear inconsistent, ask for clarification in writing before proceeding."
      ]
    },
    {
      heading: "Accounts and access links",
      body: [
        "Only use accounts and records you are authorised to access. Keep personal access links, passwords and codes private. Sign out on shared devices. If you receive someone else’s record or suspect misuse, stop viewing it and notify us through Enquire without attaching confidential material."
      ]
    },
    {
      heading: "Responsible use",
      body: [
        "Do not impersonate another person, send fraudulent enquiries, interfere with the service, bypass access controls or collect private records. We may limit access to address misuse or security risks. If this prevents access to your own documents, contact us for assistance."
      ]
    },
    {
      heading: "Plans, images and documents",
      body: [
        "The company and its licensors retain their rights in the site’s text, branding, plans and media. You may keep a copy for personal evaluation and share relevant material privately with your advisers. Obtain permission before commercial reuse or republication unless the law allows that use. Preserve notices and do not present altered plans as approved designs."
      ]
    },
    {
      heading: "Service availability and corrections",
      body: [
        "Maintenance, network failures and updates can affect access. If an important deadline is approaching, use the contact details on the site and follow the notice procedure in your agreement. A website correction cannot unilaterally change a signed agreement or remove a remedy for misleading information."
      ]
    },
    {
      heading: "Privacy and external services",
      body: [
        "The Privacy Policy and Cookie Policy describe how information is handled. External websites, maps and messaging services have their own terms. Check the recipient and payment details independently before acting on messages."
      ]
    },
    {
      heading: "Applicable law and complaints",
      body: [
        "Bangladesh law governs these website terms. To report a problem, use General Enquiry and include the page, date and a short description. A transaction dispute may have a separate notice or dispute procedure under the agreement and applicable law.",
        "Nothing here limits mandatory consumer protections, liability that cannot lawfully be excluded or the right to seek a remedy from a competent authority or court. Updates to these terms apply prospectively."
      ]
    }
  ]
};

export const propertyDisclaimer: LegalPage = {
  eyebrow: "Legal",
  title: "Property Disclaimer",
  lastUpdated: "16 December 2026",
  intro: "Use listings to compare properties and prepare questions for our team. Before you book or pay, check the specific unit, current project documents and full cost in writing.",
  sections: [
    {
      heading: "Project status and approvals",
      body: [
        "A project label or photograph alone does not establish title, permission to sell or approval of a plan. Ask to inspect the developer’s registration, relevant title and development authority documents, approved plans, approval references and any relevant encumbrance or release documents.",
        "This notice does not authorise advertising or selling a project before the required approvals and rights are in place."
      ]
    },
    {
      heading: "Images and plans",
      body: [
        "A photograph may show a particular unit, a past stage of construction or an illustrative setting. Renderings, models, sample interiors and stock images may include furniture, finishes, landscaping or views outside the sale. Check the caption, project name and written specification. Ask us if the source of an image is unclear.",
        "Interactive plans and screen measurements are for orientation. Check dimensions, floor, facing, access, parking and inclusions against the approved drawing and the schedule for your unit."
      ]
    },
    {
      heading: "Area and price",
      body: [
        "Ask for a written breakdown of the saleable area, including private space and the treatment of walls, balconies and shared areas. Compare prices using the same area basis.",
        "Confirm the total payable amount in BDT, payment dates and which parking, utility, registration, tax, maintenance and other costs are included. A displayed starting price may relate to a different unit."
      ]
    },
    {
      heading: "Availability and delivery",
      body: [
        "A unit may change status between site updates. Confirm availability before making arrangements. Progress figures and estimated completion dates describe the position reported for the project. Check the contractual handover date, specifications, permitted changes and remedies for delay."
      ]
    },
    {
      heading: "Partnerships and estimates",
      body: [
        "Development potential depends on title, access, planning restrictions, approvals and feasibility. A preliminary proposal does not establish a landowner’s allocation. Project examples and projections do not guarantee rent, resale value, appreciation or investment returns. Seek independent advice before committing."
      ]
    },
    {
      heading: "Reporting an error",
      body: [
        "If a listing differs from a document or site visit, keep a dated copy and contact us through Enquire with the project and unit reference. Ask for a written explanation. This disclaimer preserves your rights under applicable law and any binding commitments we have made."
      ]
    }
  ]
};
