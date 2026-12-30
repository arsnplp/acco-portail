import { prisma } from "@/lib/prisma";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/**
 * Capture automatique du haut des sites en ligne (le « header » visible à l'ouverture),
 * affichée sur la carte du site dans l'espace client. Prise par un Chromium sans écran
 * sur le serveur, rangée dans le bucket privé `documents`, refaite chaque semaine ou dès que l'adresse change.
 */

const VALIDITE_MS = 7 * 24 * 3600 * 1000;

type SiteCapture = { status: string; url: string | null; captureUrl: string | null; captureAt: Date | null };

/** Adresse à capturer : celle du site en ligne, complétée en https:// si besoin. */
export function adresseCapture(s: Pick<SiteCapture, "status" | "url">): string | null {
  if (s.status === "EN_CREATION" || !s.url?.trim()) return null;
  const u = s.url.trim();
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

/** Vrai si la capture manque, date de plus d'une semaine, ou montre une ancienne adresse. */
export function captureAFaire(s: SiteCapture, maintenant = Date.now()): boolean {
  const u = adresseCapture(s);
  if (!u) return false;
  return s.captureUrl !== u || !s.captureAt || maintenant - s.captureAt.getTime() > VALIDITE_MS;
}

// Les bannières cookies cachent souvent le haut du site : on les masque avant la photo.
const MASQUE_COOKIES = `
#tarteaucitronRoot, #tarteaucitronAlertBig, #axeptio_overlay, #CybotCookiebotDialog, #onetrust-consent-sdk, #cmplz-cookiebanner-container,
.cky-consent-container, .cc-window, #cookie-notice, #cookie-law-info-bar, .cookie-notice-container, #didomi-host, .didomi-popup-open,
:not(html):not(body)[id*="cookie" i], :not(html):not(body)[class*="cookie-banner" i], :not(html):not(body)[class*="consent" i] { display: none !important; }
`;

let file: Promise<unknown> = Promise.resolve();
const enCours = new Set<string>();

/** Prend la capture d'un site (une seule à la fois sur le serveur). Ne lève jamais : renvoie une erreur lisible. */
export function capturerSite(siteId: string): Promise<{ ok: true } | { error: string }> {
  if (enCours.has(siteId)) return Promise.resolve({ error: "Capture déjà en cours" });
  enCours.add(siteId);
  const tache = file.then(() => prendre(siteId)).catch((e) => ({ error: e instanceof Error ? e.message : String(e) })).finally(() => enCours.delete(siteId));
  file = tache;
  return tache;
}

/** Lance en arrière-plan les captures manquantes ou périmées de ces sites. */
export async function rafraichirCaptures(sites: (SiteCapture & { id: string })[]) {
  for (const s of sites.filter((x) => captureAFaire(x))) {
    const r = await capturerSite(s.id);
    if ("error" in r) console.error(`[capture] ${s.url} : ${r.error}`);
  }
}

async function prendre(siteId: string): Promise<{ ok: true } | { error: string }> {
  const site = await prisma.site.findUnique({ where: { id: siteId }, select: { id: true, status: true, url: true, capturePath: true } });
  const adresse = site && adresseCapture(site);
  if (!site || !adresse) return { error: "Pas d'adresse de site en ligne" };

  const { chromium } = await import("playwright-core");
  const navigateur = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  let image: Buffer;
  try {
    // reducedMotion + animations désactivées : le header est pris dans son état final, pas en pleine animation d'entrée.
    const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 }, locale: "fr-FR", reducedMotion: "reduce" });
    await page.goto(adresse, { waitUntil: "load", timeout: 25_000 }).catch(async () => { await page.goto(adresse, { waitUntil: "domcontentloaded", timeout: 15_000 }); });
    await page.addStyleTag({ content: MASQUE_COOKIES }).catch(() => {});
    await page.waitForTimeout(2500); // images du header et bannières qui arrivent en retard
    // Bannières cookies maison : tout bloc fixé à l'écran, sous la barre de navigation, qui parle de cookies.
    await page.evaluate(() => {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>("body *"))) {
        const pos = getComputedStyle(el).position;
        if ((pos === "fixed" || pos === "sticky") && el.getBoundingClientRect().top > 120 && /cookie|consent/i.test(el.innerText ?? "")) el.style.setProperty("display", "none", "important");
      }
    }).catch(() => {});
    image = await page.screenshot({ type: "jpeg", quality: 75, animations: "disabled" });
  } finally {
    await navigateur.close();
  }

  const stockage = createSupabaseAdmin().storage.from("documents");
  const chemin = `sites/${siteId}/capture-${Date.now()}.jpg`;
  const { error } = await stockage.upload(chemin, image, { contentType: "image/jpeg", upsert: false });
  if (error) return { error: error.message };
  await prisma.site.update({ where: { id: siteId }, data: { capturePath: chemin, captureUrl: adresse, captureAt: new Date() } });
  if (site.capturePath) await stockage.remove([site.capturePath]).catch(() => {});
  return { ok: true };
}
