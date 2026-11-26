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
  tone?: "default" | "inverted";
}

export function DesktopNav({ tone = "default" }: DesktopNavProps) {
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
      {/* Already carries its own solid fill, so it stays a consistent,
          recognizable brand-green pill regardless of what tone the rest
          of the header is currently reading as — same as the logo. */}
      <Link href={PUBLIC_PRIMARY_CTA.href} className={buttonVariants({ size: "sm" })}>
        {PUBLIC_PRIMARY_CTA.label}
      </Link>
    </nav>
  );
}
