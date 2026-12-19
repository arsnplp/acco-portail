import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"] });

// Un seul client pour tout le serveur, en production aussi : Next charge ce module dans plusieurs lots (pages, actions, tâches de
// démarrage) ; sans ce partage, chaque lot ouvrait ses propres connexions et le serveur occupait à lui seul toute la limite de la base.
globalForPrisma.prisma = prisma;
