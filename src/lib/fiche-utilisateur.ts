import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Donnees = Omit<Prisma.UserUncheckedCreateInput, "id" | "email">;

/**
 * Fiche de l'app (table User) pour un compte de connexion : `id` est l'identifiant réel du compte (Supabase Auth), `email` son adresse.
 * Une adresse n'a qu'un seul compte de connexion. Si une fiche porte déjà cette adresse sous un AUTRE identifiant, elle vient d'un ancien
 * compte supprimé puis recréé : on la recolle sur le compte réel (ses liens suivent) au lieu d'échouer sur l'adresse en double.
 * Sans cela, la création s'arrêtait là et le rattachement du compte à son client n'avait jamais lieu.
 */
export async function ficheUtilisateur(id: string, email: string, creation: Donnees = {}, maj: Prisma.UserUncheckedUpdateInput = {}) {
  email = email.toLowerCase();
  const autre = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (autre && autre.id !== id) {
    if (await prisma.user.findUnique({ where: { id }, select: { id: true } })) throw new Error("Deux fiches existent pour ce compte : prévenez un administrateur avant de continuer.");
    await prisma.$executeRaw`UPDATE "User" SET "id" = ${id}, "updatedAt" = now() WHERE "id" = ${autre.id}`;
  }
  return prisma.user.upsert({ where: { id }, create: { ...creation, id, email }, update: maj });
}
