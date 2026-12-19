import Link from "next/link";
import {
  Home,
  Wallet,
  HardHat,
  FileText,
  Bell,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import { Media } from "@/components/ui/Media";
import { ArchitecturalMotif } from "@/components/ui/ArchitecturalMotif";
import { Reveal } from "@/components/ui/Reveal";
import { OwnerHomeM } from "@/components/portal/OwnerHomeM";
import { AnimatedNumber } from "@/components/portal/AnimatedNumber";
import { AnimatedProgressLine } from "@/components/portal/AnimatedProgressLine";
import {
  PreviewCard,
  PreviewCardHeader,
} from "@/components/portal/PreviewCard";
import { formatBDT, formatDate } from "@/lib/format";
import { resolveUnitPlan } from "@/lib/unitPlan";
import { ownerSaleTotals } from "@/lib/ownerSaleTotals";
import type { PortalPlanLook } from "@/lib/portalPlanLook";
import type { Unit } from "@/types/unit";
import type { Project } from "@/types/project";
import type {
  OwnerOutstandingSummary,
  OwnerNextInstallment,
  OwnerProjectProgress,
  OwnerSaleSummary,
} from "@/features/ownerPortal/queries";
import type { Notification } from "@/types/notification";
import type { Document } from "@/types/document";

export interface OwnerDashboardProps {
  base: string;
  planLook?: PortalPlanLook;
  contactPhone?: string;
  firstName: string;
  units: Unit[];
  primaryProject: Project | null;
  /** Every project the owner has a flat in — used for the blueprint card's project names. */
  projects: Project[];
  outstanding: OwnerOutstandingSummary;
  nextInstallment: OwnerNextInstallment | null;
  progress: OwnerProjectProgress[];
  documents: Document[];
  notifications: Notification[];
  /** floorId → floor number, so each flat picks the right whole-floor plan. */
  floorNumbers?: Record<string, number>;
  /** The flat chosen last time on the phone Home screen. */
  initialFlatId?: string;
  /** The flat-purchase payments (price / received / remaining), customers only. */
  saleSummaries?: OwnerSaleSummary[];
}

const STATUS_LABEL: Record<OwnerNextInstallment["status"], string> = {
  upcoming: "Upcoming",
  due: "Due Soon",
  overdue: "Overdue",
  "partially-paid": "Partially Paid",
};

/** A larger, richer sibling of `PreviewCard` — for the two headline panels (Financial, Construction) that deserve more visual weight than the slim Documents/Notifications row below them. */
function StatPanel({
  href,
  icon: Icon,
  eyebrow,
  children,
  cta,
}: {
  href: string;
  icon: typeof Home;
  eyebrow: string;
  children: React.ReactNode;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="group border-border bg-surface-raised relative flex flex-col justify-between gap-8 overflow-hidden rounded-2xl border p-7 shadow-sm transition-all duration-300 ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:shadow-lg sm:p-9"
    >
      <div>
        <span className="text-label text-fg-subtle flex items-center gap-2 uppercase">
          <Icon aria-hidden className="size-4" />
          {eyebrow}
        </span>
        <div className="mt-5">{children}</div>
      </div>
      <div className="text-button text-accent flex items-center gap-1.5">
        {cta}
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 transition-transform group-hover:translate-x-1"
        />
      </div>
    </Link>
  );
}

/**
 * The shared home-screen for all three portal roles (customer/shareholder/
 * landowner) — one component, parameterized by already-resolved data
 * (never fetches itself). Visual overhaul pass: an editorial, image-led
 * hero (the primary property's real cover photo when one exists — never a
 * fabricated image, and an architectural-motif dark panel when it
 * doesn't, reusing the exact treatment the public login page already
 * established) replaces the old plain text header, then two large
 * Financial/Construction panels, then a slim secondary row — different
 * visual scales for different importance, per the brief.
 */
export function OwnerDashboard({
  base,
  planLook,
  contactPhone,
  firstName,
  units,
  primaryProject,
  projects,
  outstanding,
  nextInstallment,
  progress,
  documents,
  notifications,
  saleSummaries = [],
  floorNumbers = {},
  initialFlatId,
}: OwnerDashboardProps) {
  const unreadCount = notifications.filter(
    (n) => (n.status ?? (n.readAt ? "read" : "unread")) === "unread",
  ).length;
  const primaryUnit = units[0];
  const reportedProgress = progress.flatMap((project) =>
    project.averageProgress === null ? [] : [project.averageProgress],
  );
  const averageProgress = reportedProgress.length
    ? Math.round(reportedProgress.reduce((sum, value) => sum + value, 0) / reportedProgress.length)
    : null;
  const purchaseTotals = ownerSaleTotals(saleSummaries);
  const percentPaid =
    outstanding.totalPayable > 0
      ? Math.round((outstanding.totalPaid / outstanding.totalPayable) * 100)
      : 0;
  const coverImage = primaryProject?.media?.coverImage;

  return (
    <>
      <OwnerHomeM
        base={base}
        planLook={planLook}
        contactPhone={contactPhone}
        firstName={firstName}
        initialFlatId={initialFlatId}
        units={units.map((u) => ({
          id: u.id,
          unitNumber: u.unitNumber,
          projectName:
            projects.find((p) => p.id === u.projectId)?.name ?? "Your property",
          ...(() => {
            const plan = resolveUnitPlan(
              u,
              projects.find((p) => p.id === u.projectId),
              floorNumbers[u.floorId],
              { forOwner: true },
            );
            return { layoutImage: plan.src, highlight: plan.highlight };
          })(),
          bedrooms: u.bedrooms,
          bathrooms: u.bathrooms,
          balconies: u.balconies,
          sizeSqft: u.sizeSqft,
          facing: u.facing,
        }))}
        totalPayable={outstanding.totalPayable}
        totalPaid={outstanding.totalPaid}
        totalOutstanding={outstanding.totalOutstanding}
        percentPaid={percentPaid}
        nextInstallment={nextInstallment}
        built={averageProgress}
        currentStage={progress.length === 1 ? progress[0]?.currentStageName : undefined}
        flatHidden={saleSummaries.length > 0 && saleSummaries.every((x) => !x.visible)}
      flatPayments={
        purchaseTotals === null
          ? null
          : (() => {
              const shown = saleSummaries.filter((x) => x.visible);
              const last = shown.flatMap((x) => x.payments).sort((a, b) => b.date.localeCompare(a.date))[0];
              return {
                ...purchaseTotals,
                last: last ? { amount: last.amount, date: last.date, method: last.method } : null,
                next: (() => {
                  const open = shown.flatMap((x) => x.installments).filter((i) => i.status !== "paid").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
                  return open[0] ? { amount: open[0].remaining, dueDate: open[0].dueDate, status: open[0].status, left: open.length } : null;
                })(),
              };
            })()
      }
        paymentFlats={
          saleSummaries.length === 0
            ? undefined
            : units.map((u) => {
                const sale = saleSummaries.find((x) => x.unitId === u.id);
                const visible = sale?.visible ? sale : undefined;
                const last = visible?.payments.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
                const open = visible?.installments.filter((i) => i.status !== "paid").sort((a, b) => a.dueDate.localeCompare(b.dueDate)) ?? [];
                return {
                  id: u.id,
                  unitNumber: u.unitNumber,
                  projectName: projects.find((p) => p.id === u.projectId)?.name ?? "Your property",
                  hidden: sale ? !sale.visible : false,
                  pay: visible
                    ? {
                        price: visible.price,
                        paid: visible.paid,
                        remaining: visible.remaining,
                        percent: visible.price > 0 ? Math.min(100, Math.round((visible.paid / visible.price) * 100)) : 0,
                        last: last ? { amount: last.amount, date: last.date, method: last.method } : null,
                        next: open[0] ? { amount: open[0].remaining, dueDate: open[0].dueDate, status: open[0].status, left: open.length } : null,
                        installments: visible.installments,
                      }
                    : null,
                };
              })
        }
      documentCount={documents.length}
        unreadCount={unreadCount}
      />
      <div className="mx-auto hidden max-w-4xl flex-col gap-10 p-4 pb-16 sm:gap-12 sm:p-6 lg:flex lg:p-10">
        <Reveal>
          <Link
            href={units.length > 0 ? `${base}/property` : "#"}
            aria-disabled={units.length === 0}
            className="group border-border relative block h-[300px] overflow-hidden rounded-3xl border shadow-md sm:h-[380px]"
          >
            {coverImage ? (
              <div className="absolute inset-0">
                <Media
                  src={coverImage}
                  alt=""
                  ratio="auto"
                  containerClassName="h-full"
                  sizes="100vw"
                  priority
                  overlay
                  className="transition-transform duration-700 ease-[var(--ease-standard)] group-hover:scale-105"
                />
              </div>
            ) : (
              <div className="bg-accent absolute inset-0 overflow-hidden">
                <div
                  aria-hidden
                  className="bg-premium/25 pointer-events-none absolute top-[-10%] right-[-5%] size-[320px] rounded-full blur-[90px]"
                />
                <ArchitecturalMotif
                  fit="cover"
                  className="absolute inset-x-0 bottom-0 h-[94%] w-full text-white/15"
                />
                <div className="from-accent-strong/70 via-accent-strong/15 absolute inset-0 bg-gradient-to-t to-transparent" />
              </div>
            )}

            <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-10">
              <p className="text-label uppercase text-white/60">Welcome back</p>
              <h1 className="text-display-xl mt-1 text-white">{firstName}</h1>
              {units.length > 0 ? (
                <p className="text-body-lg mt-2 text-white/85">
                  {units.length === 1
                    ? `${primaryProject?.name ?? "Your property"} · Unit ${primaryUnit.unitNumber}`
                    : `${units.length} properties across your account`}
                </p>
              ) : (
                <p className="text-body-lg mt-2 text-white/85">
                  No property is linked to your account yet.
                </p>
              )}
            </div>

            {units.length > 0 && (
              <span className="bg-fg/60 text-white absolute top-6 right-6 hidden items-center gap-1.5 rounded-full px-4 py-2 text-caption backdrop-blur-sm transition-colors group-hover:bg-fg/75 sm:flex">
                View Property
                <ArrowUpRight aria-hidden className="size-3.5" />
              </span>
            )}
          </Link>
        </Reveal>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Reveal>
            <StatPanel
              href={`${base}/payments`}
              icon={Wallet}
              eyebrow="Payments"
              cta="View Payments"
            >
              {purchaseTotals && (
                <div className={outstanding.totalPayable > 0 ? "mb-5 border-b border-border pb-5" : ""}>
                  <p className="text-caption text-fg-muted">Property purchase balance</p>
                  <p className="text-display-m text-fg">{formatBDT(purchaseTotals.remaining)}</p>
                  <p className="text-body-sm text-fg-muted mt-1.5">
                    {formatBDT(purchaseTotals.paid)} paid across {purchaseTotals.count} {purchaseTotals.count === 1 ? "flat" : "flats"} with visible records
                  </p>
                </div>
              )}
              {outstanding.totalPayable > 0 ? (
                <>
                  <p className="text-caption text-fg-muted">Shared construction costs remaining</p>
                  <p className={purchaseTotals ? "text-h3 text-fg" : "text-display-m text-fg"}>{formatBDT(outstanding.totalOutstanding)}</p>
                  <p className="text-body-sm text-fg-muted mt-1.5">
                    {formatBDT(outstanding.totalPaid)} paid of {formatBDT(outstanding.totalPayable)}
                  </p>
                  {nextInstallment && (
                    <p className="text-caption text-fg-muted mt-3">
                      Next construction payment {formatBDT(nextInstallment.amount)} · {formatDate(new Date(nextInstallment.dueDate))} · {STATUS_LABEL[nextInstallment.status]}
                    </p>
                  )}
                </>
              ) : !purchaseTotals ? (
                <p className="text-body text-fg-subtle">
                  {saleSummaries.length ? "Contact the office for your property purchase statement." : "No payment plan is active yet."}
                </p>
              ) : null}
            </StatPanel>
          </Reveal>

          <Reveal delay={80}>
            <StatPanel
              href={`${base}/construction`}
              icon={HardHat}
              eyebrow="Construction Progress"
              cta="View Construction"
            >
              {averageProgress === null ? (
                <p className="text-body text-fg-subtle">
                  No construction updates are available yet.
                </p>
              ) : (
                <>
                  <p className="text-display-m text-fg">
                    <AnimatedNumber value={averageProgress} suffix="%" />
                  </p>
                  <p className="text-body-sm text-fg-muted mt-1.5">
                    {reportedProgress.length === 1
                      ? progress.find((project) => project.averageProgress !== null)?.projectName
                      : `Average across ${reportedProgress.length} projects with reported progress`}
                  </p>
                  <div className="mt-5">
                    <AnimatedProgressLine percent={averageProgress} />
                  </div>
                </>
              )}
            </StatPanel>
          </Reveal>
        </div>

        <Reveal className="grid grid-cols-2 gap-4">
          <PreviewCard href={`${base}/documents`}>
            <PreviewCardHeader icon={FileText} label="Documents" />
            <p className="text-h2 text-fg">{documents.length}</p>
            <p className="text-body-sm text-fg-muted">
              {documents.length === 0
                ? "No documents are available yet."
                : "Available to view"}
            </p>
          </PreviewCard>

          <PreviewCard href={`${base}/notifications`}>
            <PreviewCardHeader icon={Bell} label="Notifications" />
            <p className="text-h2 text-fg">{unreadCount}</p>
            <p className="text-body-sm text-fg-muted">
              {unreadCount === 0 ? "You're all caught up." : "Unread"}
            </p>
          </PreviewCard>
        </Reveal>
      </div>
    </>
  );
}
