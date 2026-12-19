import Link from "next/link";
import {
  PUBLIC_NAV_PRIMARY,
  PUBLIC_NAV_FOUNDER,
  PUBLIC_PRIMARY_CTA,
} from "@/config/navigation";
import { NavLink } from "@/components/ui/NavLink";
import { buttonVariants } from "@/components/ui/Button";
import { MoreMenu } from "./MoreMenu";

export interface DesktopNavProps {
  home?: boolean;
  tone?: "default" | "inverted";
}

export function DesktopNav({ tone = "default", home }: DesktopNavProps) {
  return (
    <nav aria-label="Primary" className="hidden items-center gap-8 lg:flex">
      {PUBLIC_NAV_PRIMARY.map((item) => (
        <NavLink key={item.href} href={item.href} tone={tone}>
          {item.label}
        </NavLink>
      ))}
      <NavLink href={PUBLIC_NAV_FOUNDER.href} tone={tone}>
        {PUBLIC_NAV_FOUNDER.label}
      </NavLink>
      <MoreMenu tone={tone} />
      <Link href={PUBLIC_PRIMARY_CTA.href} className={home ? "border border-white/60 px-5 py-2 text-sm text-white hover:bg-white/10" : buttonVariants({ size: "sm" })}>
        {PUBLIC_PRIMARY_CTA.label}
      </Link>
    </nav>
  );
}
