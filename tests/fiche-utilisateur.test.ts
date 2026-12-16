import { describe, it, expect, vi, beforeEach } from "vitest";

type Ligne = { id: string; email: string; firstName?: string | null; role?: string };
const base: { lignes: Ligne[] } = { lignes: [] };
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) => base.lignes.find((l) => (where.id ? l.id === where.id : l.email === where.email)) ?? null,
      upsert: async ({ where, create, update }: { where: { id: string }; create: Ligne; update: Partial<Ligne> }) => {
        const l = base.lignes.find((x) => x.id === where.id);
        if (l) return Object.assign(l, update);
        if (base.lignes.some((x) => x.email === create.email)) throw new Error("Unique constraint failed on the fields: (`email`)");
        base.lignes.push({ ...create });
        return create;
      },
    },
    // UPDATE "User" SET "id" = <nouveau> … WHERE "id" = <ancien>
    $executeRaw: async (_: TemplateStringsArray, nouveau: string, ancien: string) => { const l = base.lignes.find((x) => x.id === ancien); if (l) l.id = nouveau; return l ? 1 : 0; },
  },
}));
import { ficheUtilisateur } from "@/lib/fiche-utilisateur";

describe("fiche de l'app pour un compte de connexion", () => {
  beforeEach(() => { base.lignes = []; });

  it("crée la fiche quand elle n'existe pas", async () => {
    await ficheUtilisateur("compte-1", "Rachid@Ex.fr", { firstName: "Rachid", role: "CLIENT" });
    expect(base.lignes).toEqual([{ id: "compte-1", email: "rachid@ex.fr", firstName: "Rachid", role: "CLIENT" }]);
  });

  it("ne change rien à une fiche déjà en place", async () => {
    base.lignes = [{ id: "compte-1", email: "rachid@ex.fr", firstName: "Rachid" }];
    await ficheUtilisateur("compte-1", "rachid@ex.fr", { firstName: "Autre" });
    expect(base.lignes).toEqual([{ id: "compte-1", email: "rachid@ex.fr", firstName: "Rachid" }]);
  });

  it("recolle une fiche périmée (même adresse, ancien identifiant) sur le compte réel au lieu d'échouer", async () => {
    base.lignes = [{ id: "ancien-compte", email: "rachid@ex.fr", firstName: "Rachid" }];
    await ficheUtilisateur("compte-2", "rachid@ex.fr", { firstName: "Rachid", role: "CLIENT" });
    expect(base.lignes).toEqual([{ id: "compte-2", email: "rachid@ex.fr", firstName: "Rachid" }]);
  });

  it("refuse si deux fiches se disputent le même compte", async () => {
    base.lignes = [{ id: "ancien-compte", email: "rachid@ex.fr" }, { id: "compte-2", email: "autre@ex.fr" }];
    await expect(ficheUtilisateur("compte-2", "rachid@ex.fr")).rejects.toThrow(/Deux fiches/);
  });
});
