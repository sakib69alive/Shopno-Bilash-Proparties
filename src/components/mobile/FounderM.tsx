"use client";

import { useEffect, useState } from "react";
import { FounderStatement } from "@/components/founder/FounderStatement";
import { Check, ChevronDown } from "lucide-react";
import { Media } from "@/components/ui/Media";
import { useHorizontalSwipe } from "@/hooks/useHorizontalSwipe";
import { cn } from "@/lib/utils";
import { TEAM_GROUPS, TEAM_GROUP_LABEL, teamGroupOf, type TeamGroup, type TeamMember } from "@/types/teamMember";
import type { FounderProfile } from "@/types/founderProfile";
import { BottomSheet } from "./BottomSheet";
import { SectionHeading } from "./SectionHeading";

type Tab = "founder" | TeamGroup;

const GROUP_INTRO: Record<TeamGroup, string> = {
  partner: "The people we build and grow alongside.",
  shareholder: "The shareholders who back the company.",
  employee: "The team behind every project.",
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}

/** A round or rectangular monogram used wherever a person has no photo yet. */
function Monogram({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-accent-soft text-accent font-serif-display flex items-center justify-center",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/**
 * The phone Founder page: a portrait hero, then tabs — Founder (story,
 * highlights, statement, vision, principles, photos) plus one tab for each
 * group of people the admin has added under Admin → Website → Team &
 * Partners: Partners, Shareholders and Our team. A tab with nobody in it
 * doesn't appear. Tapping a person opens their card in a bottom sheet. Every
 * section that has no content simply doesn't render.
 */
export function FounderM({ profile, members }: { profile: FounderProfile; members: TeamMember[] }) {
  const [tab, setTab] = useState<Tab>("founder");
  const [open, setOpen] = useState<TeamMember | null>(null);
  const [bioOpen, setBioOpen] = useState(false);

  const grouped = TEAM_GROUPS.map((g) => ({ group: g, people: members.filter((m) => teamGroupOf(m) === g) })).filter(
    (g) => g.people.length > 0,
  );
  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "founder", label: "Founder" },
    ...grouped.map((g) => ({ value: g.group as Tab, label: TEAM_GROUP_LABEL[g.group].many, count: g.people.length })),
  ];
  const active = grouped.find((g) => g.group === tab);

  // Swipe left/right anywhere on the page to move between the tabs (Founder → Partners → Shareholders → Our team),
  // and keep the chosen tab visible in the scrolling tab rail.
  useHorizontalSwipe((direction) => {
    const order = tabs.map((t) => t.value);
    const next = order[order.indexOf(tab) + direction];
    if (next) setTab(next);
  }, tabs.length > 1);
  useEffect(() => {
    // Scroll only the rail itself (scrollIntoView could also jump the page back up to it).
    const el = document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    const rail = el?.parentElement;
    if (el && rail) rail.scrollTo({ left: el.offsetLeft - (rail.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [tab]);

  const bioLong = profile.bio.length > 420;

  return (
    <div className="flex flex-col gap-8 pt-3 pb-8 lg:hidden">
      {/* ---------- Portrait hero ---------- */}
      <section className="px-[var(--gutter)]">
        <div className="relative mx-auto max-w-[34rem] overflow-hidden rounded-[var(--m-radius-hero)] bg-[#202923] text-white shadow-[0_18px_40px_-18px_rgb(var(--shadow-color)/0.45)]">
          {profile.photo ? (
            <div className="relative aspect-square">
              <Media
                ratio="auto"
                src={profile.photo}
                alt={profile.name}
                sizes="(min-width: 580px) 544px, 100vw"
                unoptimized={profile.photo === "/founder/anisur-portrait-detail.webp"}
                containerClassName="absolute inset-0 bg-[#202923]"
                className="object-top"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-t from-[#202923] to-transparent"
              />
            </div>
          ) : (
            <Monogram name={profile.name} className="h-44 bg-[#2c3a31] text-6xl text-[#e9d7b6]" />
          )}
          <div className={cn("relative px-6 pt-5 pb-7 sm:px-8", profile.photo && "-mt-7")}>
            <p className="text-xs font-semibold tracking-[0.13em] text-[#e9d7b6] uppercase">
              The person behind the vision
            </p>
            <h1 className="font-serif-display mt-2 text-[clamp(2.35rem,8vw,3.25rem)] leading-[1.04] tracking-tight text-balance">{profile.name}</h1>
            <p className="mt-2 text-xs leading-relaxed font-semibold tracking-[0.12em] text-[#e9d7b6] uppercase">{profile.title}</p>
            {profile.intro && (
              <p className="mt-4 border-t border-white/15 pt-4 text-[0.9375rem] leading-relaxed text-white/85">{profile.intro}</p>
            )}
          </div>
        </div>
      </section>

      {/* ---------- Tabs ---------- */}
      {tabs.length > 1 && (
        <div
          role="tablist"
          aria-label="Founder page sections"
          className="no-scrollbar border-border -mt-2 flex gap-7 overflow-x-auto border-b px-[var(--gutter)]"
        >
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={cn(
                "relative h-12 shrink-0 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors duration-200",
                tab === t.value ? "text-fg" : "text-fg-subtle",
              )}
            >
              {t.label}
              {t.count !== undefined && <span className="text-fg-subtle ml-1.5 text-xs font-medium tabular-nums">{t.count}</span>}
              <span
                aria-hidden
                className={cn(
                  "bg-accent absolute inset-x-0 -bottom-px h-0.5 rounded-full transition-opacity duration-200",
                  tab === t.value ? "opacity-100" : "opacity-0",
                )}
              />
            </button>
          ))}
        </div>
      )}

      {/* ---------- Founder tab ---------- */}
      {tab === "founder" && (
        <div className="page-enter flex flex-col gap-8">
          {profile.bio && (
            <section className="px-[var(--gutter)]">
              <p className="text-label text-premium uppercase">The journey</p>
              <div className="relative mt-3">
                <p
                  className={cn(
                    "text-[1.0625rem] leading-[1.7] whitespace-pre-line",
                    bioLong && !bioOpen && "line-clamp-[9]",
                  )}
                >
                  {profile.bio}
                </p>
              </div>
              {bioLong && (
                <button
                  type="button"
                  onClick={() => setBioOpen((v) => !v)}
                  aria-expanded={bioOpen}
                  className="text-accent mt-2 flex min-h-11 items-center gap-1 text-sm font-semibold"
                >
                  {bioOpen ? "Show less" : "Read more"}
                  <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-200", bioOpen && "rotate-180")} />
                </button>
              )}
            </section>
          )}

          {profile.highlights.length > 0 && (
            <section className="px-[var(--gutter)]">
              <ul className="bg-surface-raised border-border divide-border divide-y overflow-hidden rounded-[var(--m-radius-card)] border">
                {profile.highlights.map((h) => (
                  <li key={h} className="flex gap-3 p-4">
                    <span className="bg-accent-soft text-accent mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full">
                      <Check aria-hidden className="size-3.5" />
                    </span>
                    <p className="text-body-sm">{h}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <FounderStatement profile={profile} />

          {profile.principles.length > 0 && (
            <section className="flex flex-col gap-4">
              <SectionHeading title="Principles" />
              <ol className="flex flex-col gap-3 px-[var(--gutter)]">
                {profile.principles.map((p, i) => (
                  <li key={p} className="bg-surface-raised border-border flex items-start gap-4 rounded-[var(--m-radius-card)] border p-4">
                    <span className="font-serif-display text-accent text-[1.75rem] leading-none tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <p className="text-body-sm pt-0.5">{p}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}

      {/* ---------- People tabs ---------- */}
      {active && (
        <section key={active.group} className="page-enter px-[var(--gutter)]">
          <p className="text-fg-muted text-[0.9375rem]">{GROUP_INTRO[active.group]}</p>

          {active.group === "employee" ? (
            <ul className="bg-surface-raised border-border divide-border mt-4 divide-y overflow-hidden rounded-[var(--m-radius-card)] border">
              {active.people.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setOpen(m)}
                    className="flex min-h-[4.5rem] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors active:bg-surface"
                  >
                    {m.photo ? (
                      <Media
                        ratio="square"
                        src={m.photo}
                        alt={m.name}
                        sizes="56px"
                        containerClassName="size-14 shrink-0 rounded-full"
                      />
                    ) : (
                      <Monogram name={m.name} className="size-14 shrink-0 rounded-full text-xl" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="font-display block truncate text-base font-semibold">{m.name}</span>
                      <span className="text-fg-muted block truncate text-sm">{m.title}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {active.people.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOpen(m)}
                  className="group text-left transition-transform active:scale-[0.97]"
                >
                  {m.photo ? (
                    <Media
                      ratio="portrait"
                      src={m.photo}
                      alt={m.name}
                      sizes="(min-width: 640px) 45vw, 46vw"
                      containerClassName="rounded-[var(--m-radius-card)]"
                    />
                  ) : (
                    <Monogram name={m.name} className="aspect-[3/4] w-full rounded-[var(--m-radius-card)] text-5xl" />
                  )}
                  <p className="font-display mt-2.5 text-[0.9375rem] leading-snug font-semibold">{m.name}</p>
                  <p className="text-fg-muted text-xs leading-snug">{m.title}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ---------- Person detail sheet ---------- */}
      <BottomSheet
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? TEAM_GROUP_LABEL[teamGroupOf(open)].one : "Profile"}
        className="lg:hidden"
      >
        {open && (
          <div>
            {open.photo ? (
              <Media
                ratio="portrait"
                src={open.photo}
                alt={open.name}
                sizes="(min-width: 640px) 480px, 90vw"
                containerClassName="mx-auto max-h-[22rem] rounded-[var(--m-radius-card)]"
              />
            ) : (
              <Monogram name={open.name} className="mx-auto h-48 w-full rounded-[var(--m-radius-card)] text-7xl" />
            )}
            <span aria-hidden className="bg-premium mt-5 mb-3 block h-px w-12" />
            <p className="font-serif-display text-[2rem] leading-[1.05]">{open.name}</p>
            <p className="text-fg-muted mt-2 text-xs font-semibold tracking-[0.18em] uppercase">{open.title}</p>
            {open.bio && <p className="text-fg-muted mt-4 text-[0.9375rem] leading-relaxed">{open.bio}</p>}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
