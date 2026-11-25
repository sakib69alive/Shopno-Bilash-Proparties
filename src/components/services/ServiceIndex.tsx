import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { services } from "@/content/services";

export function ServiceIndex() {
  return (
    <nav aria-label="Services directory" className="rounded-2xl bg-[#203e32] px-[clamp(1.75rem,3vw,3.75rem)] py-8 text-[#faf6e9]">
      <h2 className="mb-5 text-sm font-medium tracking-wide text-[#e5d7b9]">Every Way to Work With Us</h2>
      <ul className="border-t border-white/25">
        {services.map((service) => (
          <li key={service.id} className="border-b border-white/20 last:border-b-0">
            <Link href={service.featured ? `#${service.id}` : service.ctaHref}
              className="group grid grid-cols-[2rem_1fr_auto] items-baseline gap-3 py-3.5 focus-visible:outline-offset-4">
              <span className="text-xs tabular-nums text-[#ddcdaa]">{service.number}</span>
              <span>
                <span className="block font-serif-display text-[clamp(1.6rem,2.25vw,2.7rem)] leading-tight">{service.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-[#d4ded2]">{service.description}</span>
              </span>
              <ArrowUpRight aria-hidden size={18} className="self-center text-[#e5d7b9] motion-safe:transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
