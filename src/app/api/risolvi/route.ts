import { connection } from "next/server";
import { resolveAsin } from "@/lib/admin/resolve";

// Verifica rapida: quale ASIN ricava il sito da un link (segue solo short link Amazon).
export async function GET(request: Request) {
  await connection();
  const link = new URL(request.url).searchParams.get("link") ?? "";
  const asin = link ? await resolveAsin(link.slice(0, 500)) : null;
  let debug: unknown = null;
  if (!asin && /^https:\/\/(link\.amazon|amzlinks\.in)\//.test(link)) {
    const r = await fetch(link, { redirect: "manual", cache: "no-store", headers: { "User-Agent": "Mozilla/5.0" } }).catch((e) => ({ error: String(e) }));
    debug = "error" in r ? r : { status: r.status, location: r.headers.get("location"), body: (await r.text()).slice(0, 1500) };
  }
  return Response.json({ asin, debug }, { headers: { "Cache-Control": "no-store" } });
}
