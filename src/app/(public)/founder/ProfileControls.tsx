"use client";

import { useState } from "react";
import Image from "next/image";
import { Maximize2 } from "lucide-react";
import { Lightbox } from "@/components/ui/Lightbox";
import type { FounderGalleryImage } from "@/types/founderProfile";
import { TEAM_GROUPS, TEAM_GROUP_LABEL, teamGroupOf, type TeamMember } from "@/types/teamMember";
import s from "./profile.module.css";

export function Gallery({ images }: { images: FounderGalleryImage[] }) {
  const [index, setIndex] = useState<number | null>(null);
  return <div className={s.gallery}>
    {images.map(({src,caption}, i) => <figure key={src} className={src === "/founder/paper-journey.webp" ? s.paperStudy : undefined}>
      <button type="button" onClick={() => setIndex(i)} aria-label={`Enlarge ${caption || "image " + (i+1)}`}>
        <Image src={src} alt={caption || ""} fill unoptimized />
        <Maximize2 size={18} aria-hidden />
      </button>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>)}
    <Lightbox images={images.map(img => ({ ...img, alt: img.caption || "Founder gallery" }))}
      index={index} onClose={() => setIndex(null)} onNavigate={setIndex} label="Founder gallery" />
  </div>;
}

export function People({ members }: { members: TeamMember[] }) {
  const groups = TEAM_GROUPS.filter(g => members.some(m => teamGroupOf(m) === g));
  const [active, setActive] = useState(groups[0]);
  if (!groups.length) return null;
  return <section className={s.directory}>
    <div className={s.people}>
      <h2 className={s.desktopTitle}>Our <em>people.</em></h2>
      <h2 className={s.mobileTitle}>Behind our <em>team.</em></h2>
      <div role="group" aria-label="Team groups" className={s.filters}>
        {groups.map(group => <button key={group} type="button" aria-pressed={active === group}
          onClick={() => setActive(group)}>{TEAM_GROUP_LABEL[group].many}</button>)}
      </div>
      <div aria-live="polite">
        {groups.map(group => <section key={group} className={s.group} data-active={active === group}>
          <h3 className={s.groupTitle}>{TEAM_GROUP_LABEL[group].many}</h3>
          <ul>
            {members.filter(member => teamGroupOf(member) === group).map(member => <li key={member.id}>
              <div className={s.avatar} aria-hidden="true">
                {member.name.split(/\s+/).slice(0,2).map(word => word[0]).join("")}
                {member.photo && <Image src={member.photo} alt="" fill unoptimized
                  onError={e => { e.currentTarget.style.display = "none"; }} />}
              </div>
              <div>
                <h4>{member.name}</h4>
                <p>{member.title}{member.createdBy === "demo" && " \u00b7 Demo profile"}</p>
                {member.bio && <p>{member.bio}</p>}
              </div>
            </li>)}
          </ul>
        </section>)}
      </div>
    </div>
  </section>;
}
