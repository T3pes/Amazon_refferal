import { connection } from "next/server";
import { resolveAsin } from "@/lib/admin/resolve";

// Verifica rapida: quale ASIN ricava il sito da un link (segue solo short link Amazon).
export async function GET(request: Request) {
  await connection();
  const link = new URL(request.url).searchParams.get("link") ?? "";
  const asin = link ? await resolveAsin(link.slice(0, 500)) : null;
  return Response.json({ asin }, { headers: { "Cache-Control": "no-store" } });
}
