import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Media } from "@/components/ui/Media";
import type { Project } from "@/content/projects";

export function Hero({ project }: { project?: Project }) {
  const cover = project?.coverImage;

  return (
    <section aria-labelledby="desktop-home-title" className="bg-[linear-gradient(180deg,#edf3f7_0%,#f5f7f7_20rem,#fbfaf7_39rem)] text-[#172a3c]">
      <Container className="pt-12 pb-8 xl:pt-16">
        <div className="mx-auto max-w-4xl text-center">
          <h1
            id="desktop-home-title"
            className="font-serif-display text-[clamp(4.5rem,7vw,7.75rem)] leading-[0.95] tracking-[-0.035em]"
          >
            Places to call home.
          </h1>
          <p className="mx-auto mt-5 max-w-[52ch] text-base leading-relaxed text-[#526071] xl:text-lg">
            We develop residences and partner with landowners across Bangladesh.
          </p>
          <div className="mt-6 flex items-center justify-center gap-7">
            <Link href="/projects" className="inline-flex min-h-12 items-center gap-4 rounded-sm bg-[#172a3c] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#28455f]">
              Explore Projects <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link href="/landowners" className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold underline decoration-[#a99a84] underline-offset-4 hover:decoration-current">
              For Landowners <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </div>
        </div>

        {project && cover?.src && (
          <Link href={`/projects/${project.slug}`} className="group mt-10 block xl:mt-12">
            <Media
              src={cover.src}
              alt={cover.alt}
              ratio="auto"
              sizes="(min-width: 1280px) 1200px, (min-width: 1024px) 93vw, 1px"
              fetchPriority="high"
              className="object-[50%_24%] transition-transform duration-700 motion-safe:group-hover:scale-[1.025]"
              containerClassName="h-[clamp(19rem,30vw,28rem)] rounded-sm bg-[#e1e6e9]"
            />
            <div className="flex min-h-16 items-center justify-between gap-4 border-b border-[#dedbd3] py-3">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="font-display text-lg font-bold">{project.name}</span>
                <span className="text-sm text-[#526071]">{project.location}</span>
              </div>
              <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold group-hover:underline">
                View Project <ArrowUpRight aria-hidden className="size-4" />
              </span>
            </div>
          </Link>
        )}
      </Container>
    </section>
  );
}
