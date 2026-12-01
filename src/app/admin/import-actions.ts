"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/admin/session";
import { adminRest, isAdmin } from "@/lib/admin/db";
import { lastCreatorsError, searchDeals } from "@/lib/creators-api";
import type { TgState } from "./telegram-actions";

const MIN_SAVING = 40;
const TARGET = 10;

/**
 * Trova fino a 10 prodotti nuovi in offerta (sconto ≥40%) tramite la Creators API, distribuiti tra le categorie,
 * e li aggiunge al catalogo come "solo in offerta" (si nascondono da soli a fine offerta).
 * Il giro delle 9 li pubblica poi su Telegram.
 */
export async function importDealsAction(): Promise<TgState> {
  const s = await requireSession();
  if (!s) redirect("/admin/login");
  if (!(await isAdmin(s))) return { error: "Account non abilitato." };

  const cats = await adminRest<{ slug: string; name: string }[]>(s, "ar_categories?select=slug,name&order=sort,slug");
  const known = new Set((await adminRest<{ asin: string }[]>(s, "ar_products?select=asin")).map((r) => r.asin));
  if (!cats.length) return { error: "Crea prima almeno una categoria." };

  const perCat = Math.max(1, Math.ceil(TARGET / cats.length));
  const added: string[] = [];
  for (const c of cats) {
    if (added.length >= TARGET) break;
    const found = await searchDeals(c.name, MIN_SAVING, 10);
    if (found === null) {
      if (/AssociateNotEligible|eligibility/i.test(lastCreatorsError ?? "")) {
        return { error: "La Creators API non è ancora attiva per il tuo account (servono 10 vendite spedite in 30 giorni). Il pulsante funzionerà da solo appena Amazon la attiva." };
      }
      return { error: `Amazon non ha risposto: ${lastCreatorsError ?? "errore sconosciuto"}` };
    }
    let n = 0;
    for (const f of found) {
      if (n >= perCat || added.length >= TARGET) break;
      if (known.has(f.asin) || !f.live.title || (f.live.savingPercent ?? 0) < MIN_SAVING) continue;
      await adminRest(s, "ar_products", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          asin: f.asin,
          category: c.slug,
          name: f.live.title.slice(0, 120),
          note: "",
          pros: (f.live.features ?? []).map((x) => x.slice(0, 140)).slice(0, 3),
          image_url: f.live.imageUrl ?? null,
          deal_only: true,
          active: true,
        }),
      }).catch(() => null);
      known.add(f.asin);
      added.push(f.asin);
      n++;
    }
    await new Promise((r) => setTimeout(r, 1100)); // limite: 1 richiesta al secondo
  }
  updateTag("catalog");
  if (!added.length) return { error: `Nessuna nuova offerta con sconto dal ${MIN_SAVING}% trovata oggi nelle tue categorie.` };
  return { ok: `Aggiunti ${added.length} prodotti in offerta (sconto dal ${MIN_SAVING}%). Verranno pubblicati su Telegram al giro delle 9, oppure subito da Telegram → «Pubblica ora».` };
}
