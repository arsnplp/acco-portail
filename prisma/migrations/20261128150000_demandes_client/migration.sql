-- CreateEnum
CREATE TYPE "DemandeClientStatut" AS ENUM ('A_TRAITER', 'EN_COURS', 'TRAITEE');

-- CreateTable
CREATE TABLE "DemandeClient" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userId" TEXT,
    "siteId" TEXT,
    "kind" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "detail" TEXT,
    "statut" "DemandeClientStatut" NOT NULL DEFAULT 'A_TRAITER',
    "note" TEXT,
    "traiteParId" TEXT,
    "prisEnChargeAt" TIMESTAMP(3),
    "traiteAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DemandeClient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DemandeClient_statut_createdAt_idx" ON "DemandeClient"("statut", "createdAt");

-- CreateIndex
CREATE INDEX "DemandeClient_clientId_createdAt_idx" ON "DemandeClient"("clientId", "createdAt");

-- AddForeignKey
ALTER TABLE "DemandeClient" ADD CONSTRAINT "DemandeClient_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeClient" ADD CONSTRAINT "DemandeClient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeClient" ADD CONSTRAINT "DemandeClient_traiteParId_fkey" FOREIGN KEY ("traiteParId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

