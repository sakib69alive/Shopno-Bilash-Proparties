import { reportBot } from "@/lib/security/guard";

/** Where the proxy sends requests for files this site has never had (WordPress logins, secrets files). */
async function handle(request: Request) {
  // A picture or link on someone else's page can't be used to get a real visitor blocked.
  if (request.headers.get("sec-fetch-site") !== "cross-site") await reportBot(new URL(request.url).searchParams.get("p") ?? "trap").catch(() => {});
  return new Response("Not found", { status: 404 });
}

export const GET = handle;
export const POST = handle;
export const dynamic = "force-dynamic";
