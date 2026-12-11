-- Studio : historique des créations (générées par l'IA avec la DA du client, ou demandées à l'équipe).
CREATE TYPE "StudioMode" AS ENUM ('IA', 'EQUIPE');
CREATE TYPE "StudioStatut" AS ENUM ('EN_COURS', 'PRETE', 'ERREUR', 'REFUSEE', 'ENVOYEE');

CREATE TABLE "StudioCreation" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    "userId" TEXT,
    "format" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "idee" TEXT NOT NULL,
    "mode" "StudioMode" NOT NULL,
    "statut" "StudioStatut" NOT NULL DEFAULT 'EN_COURS',
    "brief" JSONB,
    "imagePath" TEXT,
    "erreur" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudioCreation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StudioCreation_clientId_createdAt_idx" ON "StudioCreation"("clientId", "createdAt");

ALTER TABLE "StudioCreation" ADD CONSTRAINT "StudioCreation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
