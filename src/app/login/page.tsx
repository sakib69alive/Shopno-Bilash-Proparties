import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { STAFF_ROLES, getPortalHomePath } from "@/config/roles";
import { Logo } from "@/components/navigation/Logo";
import { AuthTabs } from "@/components/auth/AuthTabs";
import { LoginM } from "@/components/mobile/LoginM";
import { companySettingsRepository, COMPANY_SETTINGS_ID } from "@/features/settings/repository";

const LINK_PROBLEMS: Record<string, string> = {
  invalid: "This link isn't working any more. Please ask Shopno Bilash Properties to send you a new one.",
  inactive: "Your access is currently switched off. Please contact Shopno Bilash Properties.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const user = await getCurrentUser();
  if (user) {
    redirect(STAFF_ROLES.includes(user.role) ? "/admin" : getPortalHomePath(user.role));
  }

  const { link } = await searchParams;
  const linkProblem = link ? LINK_PROBLEMS[link] : undefined;

  const settings = await companySettingsRepository.findById(COMPANY_SETTINGS_ID);

  return (
    <main className="flex min-h-svh flex-col">
      {linkProblem && (
        <div role="alert" className="bg-error-soft text-error text-body-sm px-4 py-3 text-center font-medium">
          {linkProblem}
        </div>
      )}

      <LoginM
        logo={<Logo src={settings?.logo} mode={settings?.logoMode} displayName={settings?.displayName} className="h-16 sm:h-16" />}
      />

      <div className="hidden flex-1 grid-cols-[1.04fr_1fr] gap-8 bg-[#f3eddf] p-5 lg:grid xl:gap-12 xl:p-6">
        <div className="relative isolate flex min-h-[36rem] flex-col justify-between gap-16 overflow-hidden rounded-[1.75rem] bg-[#1b342b] bg-[url('/gallery/architectural-detail.webp')] bg-cover p-10 text-[#fff9e9] [background-position:55%_center] xl:p-14">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-t from-[#142c23] via-[#182d23]/65 via-45% to-[#192b20]/15" />
          <div className="self-start rounded-2xl bg-[#f8f1df] px-4 py-2">
            <Logo src={settings?.logo} mode={settings?.logoMode} displayName={settings?.displayName} className="h-14 sm:h-14" />
          </div>
          <div className="max-w-[31rem]">
            <div aria-hidden className="mb-5 h-px w-12 bg-[#dac295]" />
            <p className="font-serif-display text-[clamp(3.25rem,5vw,5.25rem)] leading-[0.98] tracking-tight">
              Your property.<br />
              <em className="text-[#ead5aa]">Your portal.</em>
            </p>
            <p className="mt-5 max-w-[29rem] text-base leading-relaxed text-[#fff9e9]/90">
              View your residence, payments and construction updates in one place.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center px-4 py-8 xl:pr-10">
          <div className="w-full max-w-[30rem]">
            <div className="rounded-[1.75rem] border border-[#ded4bd] bg-[#fffcf5] p-8 shadow-[0_22px_56px_-36px_rgba(62,45,24,0.35)] xl:p-10">
              <p className="text-accent mb-3 text-xs font-semibold tracking-[0.17em] uppercase">Shopno Bilash Portal</p>
              <h1 className="font-serif-display text-accent text-[3.5rem] leading-none tracking-tight">Sign in</h1>
              <p className="text-fg-muted mt-3 mb-7 text-base leading-relaxed">Use your registered phone number or staff email.</p>

              <AuthTabs />

              <div className="text-fg-muted mt-7 flex items-center gap-2.5 border-t border-[#e9e0ca] pt-5 text-sm leading-snug">
                <Lock aria-hidden className="text-accent size-4 shrink-0" />
                Private access for authorized portal users.
              </div>
            </div>

            <div className="mt-5 text-center">
              <Link href="/" className="text-accent text-sm font-medium underline decoration-[#b6ab90] underline-offset-4 hover:decoration-current">
                Back to website
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
