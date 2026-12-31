import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Mails d'accès à l'espace client : « envoyé » seulement si Resend accepte le mail.
 * Tout est simulé (base, Resend, Supabase) : aucun mail ne part, rien n'est écrit dans la vraie base.
 */
type Inv = { id: string; token?: string; clientId: string; email: string; createdAt: Date; envoyeAt: Date | null; erreurEnvoi: string | null; resendId?: string | null; livraison?: string | null; livraisonAt?: Date | null };
const etat = vi.hoisted(() => ({
  invitations: [] as Inv[],
  activites: [] as string[],
  envoi: { sent: true } as { sent: boolean; error?: string } | "exception",
  mails: [] as string[],
  html: "",
  lienErreur: null as string | null,
  statuts: {} as Record<string, string>,
  demandes: [] as string[],
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    invitation: {
      create: async ({ data }: { data: { clientId: string; email: string } }) => { const i: Inv = { id: `inv${etat.invitations.length + 1}`, token: `jeton${etat.invitations.length + 1}`, clientId: data.clientId, email: data.email, createdAt: new Date(), envoyeAt: null, erreurEnvoi: null }; etat.invitations.push(i); return i; },
      update: async ({ where, data }: { where: { id: string }; data: Partial<Inv> }) => Object.assign(etat.invitations.find((i) => i.id === where.id)!, data),
      findMany: async ({ where }: { where: { clientId: string } }) => etat.invitations.filter((i) => i.clientId === where.clientId && i.resendId),
    },
    client: { findUnique: async () => ({ id: "c1", name: "Boulangerie Test" }) },
    user: { findUnique: async () => ({ id: "u1", email: "gerant@exemple.fr", firstName: "Camille" }) },
  },
}));
vi.mock("@/lib/email", () => ({
  EXPEDITEUR: "Acco <contact@acco-lab.fr>",
  appUrl: (p: string) => `https://app.test${p}`,
  sendEmail: async ({ to, html }: { to: string; html: string }) => {
    etat.html = html;
    if (etat.envoi === "exception") throw new Error("Resend injoignable");
    if (etat.envoi.sent) { etat.mails.push(to); return { sent: true, id: `re_${etat.mails.length}` }; }
    return etat.envoi;
  },
  statutEmail: async (id: string) => { etat.demandes.push(id); return etat.statuts[id] ?? null; },
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdmin: () => ({ auth: { admin: { generateLink: async () => (etat.lienErreur ? { data: null, error: { message: etat.lienErreur } } : { data: { properties: { hashed_token: "jeton" } }, error: null }) } } }),
}));
vi.mock("@/lib/email-check", () => ({ checkRealEmail: async () => ({ ok: true }) }));
// Action serveur : équipe connectée, accès au client autorisé, journal en mémoire.
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => { throw new Error("redirect"); } }));
vi.mock("@/lib/auth", () => ({ requireTeam: async () => ({ id: "equipe1", role: "ADMIN" }) }));
vi.mock("@/lib/perimetre", () => ({ requireClientAcces: async () => {} }));
vi.mock("@/lib/permissions", () => ({ can: () => true, estExterne: () => false }));
vi.mock("@/lib/activite", () => ({ logActivite: async ({ texte }: { texte: string }) => { etat.activites.push(texte); } }));

import { sendIdentifiantsEmail, sendInvitationEmail } from "@/lib/invitations";
import { libelleLivraison, suiviEnvoi } from "@/lib/espace-client";
import { actualiserLivraisons } from "@/lib/invitations";
import { apercuMailAcces, sendInvitation } from "@/app/admin/clients/actions";

const ident = { email: "gerant@exemple.fr", firstName: "Camille", motDePasse: "Provisoire1", clientId: "c1", inviterId: "equipe1" };
const lien = { email: "gerant@exemple.fr", firstName: "Camille", clientName: "Boulangerie Test", clientId: "c1", inviterId: "equipe1" };

beforeEach(() => { etat.invitations = []; etat.activites = []; etat.mails = []; etat.envoi = { sent: true }; etat.lienErreur = null; etat.statuts = {}; etat.demandes = []; });

describe("mail avec identifiants provisoires", () => {
  it("échec Resend : pas « envoyé », tentative tracée avec l'erreur, sans date d'envoi", async () => {
    etat.envoi = { sent: false, error: "domain not verified" };
    const r = await sendIdentifiantsEmail(ident);
    expect(r).toEqual({ sent: false, error: "domain not verified" });
    expect(etat.invitations).toHaveLength(1);
    expect(etat.invitations[0]).toMatchObject({ envoyeAt: null, erreurEnvoi: "domain not verified" });
  });

  it("clé Resend absente : échec expliqué", async () => {
    etat.envoi = { sent: false };
    const r = await sendIdentifiantsEmail(ident);
    expect(r.sent).toBe(false);
    expect(etat.invitations[0].erreurEnvoi).toMatch(/clé Resend absente/);
  });

  it("envoi accepté : date d'envoi enregistrée, aucune erreur", async () => {
    const r = await sendIdentifiantsEmail(ident);
    expect(r).toEqual({ sent: true });
    expect(etat.invitations[0].envoyeAt).toBeInstanceOf(Date);
    expect(etat.invitations[0].erreurEnvoi).toBeNull();
    expect(etat.mails).toEqual(["gerant@exemple.fr"]);
  });
});

describe("mail avec lien de connexion", () => {
  it("Resend qui lève une exception : échec rendu, pas d'exception", async () => {
    etat.envoi = "exception";
    const r = await sendInvitationEmail(lien);
    expect(r).toEqual({ sent: false, error: "Resend injoignable" });
    expect(etat.invitations[0]).toMatchObject({ envoyeAt: null, erreurEnvoi: "Resend injoignable" });
  });

  it("le bouton mène à l'invitation de l'app (pas à un lien Supabase qui expire en 1 h)", async () => {
    etat.lienErreur = "ne doit pas servir";
    const r = await sendInvitationEmail(lien);
    expect(r).toEqual({ sent: true });
    expect(etat.html).toContain("https://app.test/auth/invitation/jeton1");
    expect(etat.html).not.toContain("token_hash");
    expect(etat.html).not.toMatch(/valable 1 heure/);
  });

  it("envoi accepté : date d'envoi enregistrée", async () => {
    const r = await sendInvitationEmail(lien);
    expect(r).toEqual({ sent: true });
    expect(etat.invitations[0].envoyeAt).toBeInstanceOf(Date);
  });
});

describe("bouton « Renvoyer le mail d'accès » (action sendInvitation)", () => {
  it("échec : renvoie une erreur (pas de « Mail envoyé ») et le journal le dit", async () => {
    etat.envoi = { sent: false, error: "rate limit" };
    const r = await sendInvitation("c1", "u1");
    expect(r.ok).toBeUndefined();
    expect(r.error).toMatch(/n’est pas parti \(rate limit\)/);
    expect(etat.activites[0]).toMatch(/non parti/);
  });

  it("envoi accepté : succès", async () => {
    const r = await sendInvitation("c1", "u1");
    expect(r).toEqual({ ok: "Mail envoyé à gerant@exemple.fr." });
    expect(etat.activites[0]).toMatch(/envoyé à gerant@exemple.fr/);
  });
});

describe("aperçu du mail avant envoi", () => {
  it("identifiants : expéditeur, destinataire, objet et mot de passe dans le mail, sans rien envoyer ni tracer", async () => {
    const a = await apercuMailAcces("c1", { email: "Gerant@Exemple.fr", prenom: "Camille", motDePasse: "Provisoire1" });
    expect(a).toMatchObject({ a: "gerant@exemple.fr", lienPersonnel: false });
    expect(a.de).toBeTruthy();
    expect(a.objet).toBeTruthy();
    expect(a.html).toContain("Provisoire1");
    expect(a.html).toContain("Bonjour Camille");
    expect(etat.mails).toEqual([]);
    expect(etat.invitations).toEqual([]);
  });
  it("renvoi à un compte : lien de connexion personnel annoncé, pas de mot de passe", async () => {
    const a = await apercuMailAcces("c1", { userId: "u1" });
    expect(a).toMatchObject({ a: "gerant@exemple.fr", lienPersonnel: true });
    expect(etat.mails).toEqual([]);
  });
  it("e-mail invalide : pas d'aperçu", async () => {
    expect((await apercuMailAcces("c1", { email: "pas-un-mail" })).error).toBeTruthy();
  });
});

describe("suivi affiché sur la fiche", () => {
  const t = (iso: string) => new Date(iso);
  it("une tentative échouée n'est jamais comptée comme un envoi", () => {
    expect(suiviEnvoi([{ email: "a@b.fr", createdAt: t("2026-12-30T10:00:00Z"), envoyeAt: null, erreurEnvoi: "rate limit" }], "A@b.fr"))
      .toEqual({ mailEnvoyeLe: null, derniereTentative: t("2026-12-30T10:00:00Z"), echecEnvoi: "rate limit", livraison: null });
  });
  it("échec après un envoi réussi : garde la date du vrai envoi et signale l'échec", () => {
    const s = suiviEnvoi([
      { email: "a@b.fr", createdAt: t("2026-12-28T09:00:00Z"), envoyeAt: t("2026-12-28T09:00:01Z"), erreurEnvoi: null },
      { email: "a@b.fr", createdAt: t("2026-12-30T10:00:00Z"), envoyeAt: null, erreurEnvoi: "rate limit" },
    ], "a@b.fr");
    expect(s).toEqual({ mailEnvoyeLe: t("2026-12-28T09:00:01Z"), derniereTentative: t("2026-12-30T10:00:00Z"), echecEnvoi: "rate limit", livraison: null });
  });
  it("renvoi réussi après un échec : plus d'erreur affichée", () => {
    const s = suiviEnvoi([
      { email: "a@b.fr", createdAt: t("2026-12-30T10:00:00Z"), envoyeAt: null, erreurEnvoi: "rate limit" },
      { email: "a@b.fr", createdAt: t("2026-12-30T10:05:00Z"), envoyeAt: t("2026-12-30T10:05:01Z"), erreurEnvoi: null },
    ], "a@b.fr");
    expect(s.echecEnvoi).toBeNull();
    expect(s.mailEnvoyeLe).toEqual(t("2026-12-30T10:05:01Z"));
  });
  it("ancienne invitation sans suivi : pas présentée comme envoyée", () => {
    expect(suiviEnvoi([{ email: "a@b.fr", createdAt: t("2026-12-01T10:00:00Z"), envoyeAt: null, erreurEnvoi: null }], "a@b.fr"))
      .toEqual({ mailEnvoyeLe: null, derniereTentative: t("2026-12-01T10:00:00Z"), echecEnvoi: null, livraison: null });
  });
});

describe("suivi de la remise (Resend)", () => {
  it("envoi accepté : l'identifiant Resend est gardé, remise « parti » en attendant", async () => {
    await sendIdentifiantsEmail(ident);
    expect(etat.invitations[0]).toMatchObject({ resendId: "re_1", livraison: "sent" });
  });

  it("met à jour la remise : rejeté par la messagerie", async () => {
    await sendIdentifiantsEmail(ident);
    etat.invitations[0].livraisonAt = new Date(Date.now() - 5 * 60_000);
    etat.statuts.re_1 = "bounced";
    await actualiserLivraisons("c1");
    expect(etat.invitations[0].livraison).toBe("bounced");
  });

  it("ne redemande pas à Resend un mail dans un état final, ni un mail vérifié il y a moins d'une minute", async () => {
    await sendIdentifiantsEmail(ident); // vérifié à l'instant
    await sendIdentifiantsEmail(ident);
    Object.assign(etat.invitations[1], { livraison: "bounced", livraisonAt: new Date(Date.now() - 3600_000) });
    await actualiserLivraisons("c1");
    expect(etat.demandes).toEqual([]);
  });

  it("Resend sans réponse : l'état connu reste", async () => {
    await sendIdentifiantsEmail(ident);
    etat.invitations[0].livraisonAt = new Date(Date.now() - 5 * 60_000);
    await actualiserLivraisons("c1");
    expect(etat.demandes).toEqual(["re_1"]);
    expect(etat.invitations[0].livraison).toBe("sent");
  });

  it("libellés : reçu en vert, rejeté en rouge, en cours en orange", () => {
    expect(libelleLivraison("delivered")).toMatchObject({ label: "reçu dans sa boîte mail", ton: "green" });
    expect(libelleLivraison("opened")?.ton).toBe("green");
    expect(libelleLivraison("bounced")?.ton).toBe("red");
    expect(libelleLivraison("complained")?.label).toMatch(/indésirable/);
    expect(libelleLivraison("sent")?.ton).toBe("orange");
    expect(libelleLivraison(null)).toBeNull();
  });

  it("le suivi de la fiche donne la remise du dernier mail parti", () => {
    const s = suiviEnvoi([{ email: "a@b.fr", createdAt: new Date(), envoyeAt: new Date(), erreurEnvoi: null, livraison: "delivered", livraisonAt: new Date() }], "a@b.fr");
    expect(s.livraison).toMatchObject({ evenement: "delivered", ton: "green" });
  });
});
