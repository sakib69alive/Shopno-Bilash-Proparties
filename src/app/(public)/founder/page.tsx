import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, Plus } from "lucide-react";
import { founderProfileRepository, FOUNDER_PROFILE_ID } from "@/features/founderProfile/repository";
import { listTeamMembersOrdered } from "@/features/teamMembers/repository";
import { Gallery, People } from "./ProfileControls";
import s from "./profile.module.css";

export const metadata: Metadata = {
  title: "Founder",
  description: "Meet the founder of Shopno Bilash Properties and discover the principles behind the company.",
};

export default async function FounderPage() {
  const [profile, members] = await Promise.all([
    founderProfileRepository.findById(FOUNDER_PROFILE_ID),
    listTeamMembersOrdered(),
  ]);
  if (!profile) return null;

  const names = profile.name.trim().split(/\s+/);
  const surname = names.pop();
  const beliefs = [
    ["Philosophy", profile.philosophy],
    ["Mission", profile.mission],
    ["Vision", profile.vision],
  ].filter(([, text]) => text);
  const story = profile.bio || profile.highlights.length || profile.gallery.length;
  return (
    <div className={s.page} data-header-tone="dark">
      <section className={s.hero} data-overlay-hero>
        <div className={s.identity}>
          <p className={s.label}>{profile.title}</p>
          <h1>{names.join(" ")} <em>{surname}</em></h1>
          {profile.intro && <p className={s.intro}>{profile.intro}</p>}
          {!!story && <a className={s.button} href="#story">Read the story <ArrowDown size={17} aria-hidden /></a>}
        </div>
        {profile.photo && <div className={s.portrait}>
          <Image src={profile.photo} alt={profile.name} fill priority unoptimized />
        </div>}
      </section>

      {!!story && <section id="story" className={s.paper}>
        <div className={s.spread}>
          <div>
            <h2>About <em>the founder.</em></h2>
            {profile.bio && <p className={s.prose}>{profile.bio}</p>}
            {!!profile.highlights.length && <details>
              <summary>Milestones <Plus aria-hidden size={20} /></summary>
              <ul>{profile.highlights.map((item,i) => <li key={i}>{item}</li>)}</ul>
            </details>}
          </div>
          {!!profile.gallery.length && <Gallery images={profile.gallery} />}
        </div>
      </section>}

      {profile.statement && <figure className={s.quote}>
        <blockquote>“{profile.statement}”</blockquote>
        <figcaption className={s.label}>{profile.name}</figcaption>
      </figure>}

      {!!(beliefs.length || profile.principles.length) && <section className={s.values}>
        <h2>Our <em>principles.</em></h2>
        <div>
          {beliefs.map(([label,text], i) => <details key={label} open={i === 0}>
            <summary>{label}<Plus size={22} aria-hidden /></summary>
            <p>{text}</p>
          </details>)}
          {!!profile.principles.length && <details open={!beliefs.length}>
            <summary>Principles<Plus size={22} aria-hidden /></summary>
            <ul>{profile.principles.map((item,i) => <li key={i}>{item}</li>)}</ul>
          </details>}
        </div>
      </section>}
      <People members={members} />
    </div>
  );
}
