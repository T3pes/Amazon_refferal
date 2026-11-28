import "server-only";
import { extractAsin } from "@/lib/affiliate";

// Short link di Amazon: amzn.to / amzn.eu / a.co e il nuovo link.amazon di SiteStripe (passa da amzlinks.in)
const SHORT_HOSTS = new Set(["amzn.to", "amzn.eu", "a.co", "link.amazon", "www.link.amazon", "amzlinks.in"]);
const AMAZON_HOST = /(^|\.)amazon\.[a-z.]+$/;

async function nextHop(url: URL): Promise<URL | null> {
  // Alcuni short link non rispondono a HEAD: in quel caso riprova con GET
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetch(url, { method, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(6000) });
      const loc = res.headers.get("location");
      if (loc) return new URL(loc, url);
    } catch { /* prova il metodo successivo */ }
  }
  return null;
}

/** ASIN da: codice ASIN, link Amazon oppure short link (seguito solo verso domini Amazon, max 4 passaggi). */
export async function resolveAsin(input: string): Promise<string | null> {
  const direct = extractAsin(input);
  if (direct) return direct;
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !SHORT_HOSTS.has(url.hostname)) return null;
  for (let i = 0; i < 4; i++) {
    const target = await nextHop(url);
    if (!target || target.protocol !== "https:") return null;
    if (!AMAZON_HOST.test(target.hostname) && !SHORT_HOSTS.has(target.hostname)) return null;
    const asin = extractAsin(target.toString());
    if (asin) return asin;
    url = target;
  }
  return null;
}
