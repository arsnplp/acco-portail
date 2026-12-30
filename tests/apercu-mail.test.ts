import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Aperçu avant envoi : chaque mail déclenché à la main se voit tel qu'il partira (expéditeur, destinataires, objet, contenu),
 * et l'aperçu n'envoie, ne crée et ne modifie jamais rien. Tout est simulé : aucune base réelle, aucun mail.
 */
const { etat, ecrit } = vi.hoisted(() => {
  const etat = { envois: [] as string[], ecritures: [] as string[], membres: true };
  return { etat, ecrit: (quoi: string) => async () => { etat.ecritures.push(quoi); return {}; } };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    tacheClient: {
      findUnique: async ({ where }: { where: { id: string } }) => (where.id === "t1" ? { clientId: "c1", siteId: "s1", source: "mail:modif_finie:cr1" } : where.id === "t2" ? { clientId: "c1", siteId: null, source: "autre" } : null),
      create: ecrit("tache"), update: ecrit("tache"), updateMany: ecrit("tache"),
    },
    client: { findUnique: async () => ({ commercial: { firstName: "Bilel" }, email: etat.membres ? "fiche@exemple.fr" : null, name: "Boulangerie" }) },
    site: { findUnique: async () => ({ id: "s1", clientId: "c1", url: "https://boulangerie.fr", version: 2 }), update: ecrit("site") },
    setting: { findUnique: async () => null, findMany: async () => [] },
    clientMembership: { findMany: async () => (etat.membres ? [{ user: { email: "gerant@exemple.fr", firstName: "Camille", notificationPref: null } }, { user: { email: "associe@exemple.fr", firstName: "Léo", notificationPref: null } }] : []) },
    prospectContact: { findFirst: async () => null },
    contrat: { findUnique: async () => ({ clientId: "c1" }), update: ecrit("contrat") },
  },
}));
vi.mock("@/lib/email", () => ({
  EXPEDITEUR: "Acco <contact@acco-lab.fr>",
  appUrl: (p: string) => `https://app.test${p}`,
  sendEmail: async ({ to }: { to: string }) => { etat.envois.push(to); return { sent: true, id: "x" }; },
  layout: (titre: string, corps: string, b?: { label: string; href: string }) => `<h1>${titre}</h1>${corps}${b ? `<a href="${b.href}">${b.label}</a>` : ""}`,
}));
vi.mock("@/lib/push", () => ({ sendPushToUser: async () => { etat.envois.push("push"); } }));
vi.mock("@/lib/activite", () => ({ logActivite: ecrit("activite") }));
vi.mock("@/lib/auth", () => ({ requireTeam: async () => ({ id: "equipe1", role: "ADMIN" }) }));
vi.mock("@/lib/perimetre", () => ({ requireClientAcces: async () => {}, requireSiteAcces: async () => {} }));
vi.mock("@/lib/permissions", () => ({ can: () => true, estExterne: () => false }));
vi.mock("next/navigation", () => ({ unstable_rethrow: () => {} }));
vi.mock("@/lib/gmail-send", () => ({
  expediteurGmail: async () => ({ de: "Bilel <bilel@acco-lab.fr>" }),
  envoyerParGmail: async ({ to }: { to: string }) => { etat.envois.push(to); return { ok: true, id: "g", de: "x" }; },
}));
vi.mock("@/lib/contrats", () => ({
  apercuEnvoiContrat: async (_id: string, _u: string, dest: { nom: string; email: string } | null) => ({ de: "Bilel <bilel@acco-lab.fr>", a: dest?.email ?? "signataire@exemple.fr", objet: "Votre contrat ACCO LAB C-1", html: "<p>contrat</p>" }),
}));

import { apercuMail } from "@/app/admin/mails/actions";

beforeEach(() => { etat.envois = []; etat.ecritures = []; etat.membres = true; });

describe("aperçu des mails avant envoi", () => {
  it("tâche « Envoyer le mail » : vrai contenu, tous les destinataires, rien n'est envoyé ni écrit", async () => {
    const a = await apercuMail({ kind: "tache", tacheId: "t1" });
    expect(a.error).toBeUndefined();
    expect(a.de).toBe("Acco <contact@acco-lab.fr>");
    expect(a.a).toBe("gerant@exemple.fr, associe@exemple.fr (un mail par personne)");
    expect(a.objet!.length).toBeGreaterThan(5);
    expect(a.html).toContain("Bonjour Camille,");
    expect(a.html).toContain("https://app.test/sites/s1/modifications/cr1");
    expect(etat.envois).toEqual([]);
    expect(etat.ecritures).toEqual([]);
  });

  it("demande d'avis, maquette, site en ligne : mails d'étape rendus avec les données du client", async () => {
    const avis = await apercuMail({ kind: "avis", clientId: "c1" });
    expect(avis.html).toContain("https://g.page/r/");
    expect(avis.note).toContain("Une seule demande");
    const maquette = await apercuMail({ kind: "maquette", siteId: "s1" });
    expect(maquette.objet).toContain("nouvelle version");
    expect(maquette.html).toContain("https://app.test/sites/s1");
    const pret = await apercuMail({ kind: "site_pret", siteId: "s1" });
    expect(pret.html).toContain("https://boulangerie.fr");
    expect(etat.envois).toEqual([]);
    expect(etat.ecritures).toEqual([]);
  });

  it("sans destinataire ou sans mail à envoyer : une erreur lisible, pas d'aperçu", async () => {
    etat.membres = false;
    const a = await apercuMail({ kind: "avis", clientId: "c1" });
    expect(a.error).toBe("Aucun destinataire : ajoutez un contact avec un email sur la fiche du client (ou le client a coupé ses emails).");
    expect(a.html).toBeUndefined();
    expect((await apercuMail({ kind: "tache", tacheId: "t2" })).error).toBe("Ce mail est introuvable.");
  });

  it("contrat : boîte Gmail d'envoi, destinataire saisi, adresse invalide refusée", async () => {
    const a = await apercuMail({ kind: "contrat", contratId: "k1", email: "Signe@Exemple.fr", nom: "Marie" });
    expect(a).toMatchObject({ de: "Bilel <bilel@acco-lab.fr>", a: "signe@exemple.fr", objet: "Votre contrat ACCO LAB C-1" });
    expect((await apercuMail({ kind: "contrat", contratId: "k1", email: "pas-une-adresse" })).error).toBe("Adresse email invalide.");
    expect(etat.envois).toEqual([]);
    expect(etat.ecritures).toEqual([]);
  });
});
