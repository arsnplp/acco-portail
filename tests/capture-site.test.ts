import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdmin: () => ({}) }));
import { adresseCapture, captureAFaire } from "@/lib/capture-site";

const JOUR = 24 * 3600 * 1000;
const maintenant = new Date("2026-12-30T12:00:00Z").getTime();

describe("capture du haut du site", () => {
  it("ne capture que les sites sortis de création et qui ont une adresse", () => {
    expect(adresseCapture({ status: "EN_CREATION", url: "https://a.fr" })).toBeNull();
    expect(adresseCapture({ status: "EN_LIGNE", url: null })).toBeNull();
    expect(adresseCapture({ status: "EN_LIGNE", url: " fruitier13.fr " })).toBe("https://fruitier13.fr");
    expect(adresseCapture({ status: "EN_LIGNE", url: "http://www.maisonchantal.fr" })).toBe("http://www.maisonchantal.fr");
  });

  it("refait la capture si elle manque, date de plus d'une semaine ou montre une ancienne adresse", () => {
    const base = { status: "EN_LIGNE", url: "https://a.fr", captureUrl: "https://a.fr" };
    expect(captureAFaire({ ...base, captureAt: null }, maintenant)).toBe(true);
    expect(captureAFaire({ ...base, captureAt: new Date(maintenant - 2 * JOUR) }, maintenant)).toBe(false);
    expect(captureAFaire({ ...base, captureAt: new Date(maintenant - 8 * JOUR) }, maintenant)).toBe(true);
    expect(captureAFaire({ ...base, captureUrl: "https://ancien.fr", captureAt: new Date(maintenant) }, maintenant)).toBe(true);
    expect(captureAFaire({ ...base, url: null, captureAt: null }, maintenant)).toBe(false);
  });
});
