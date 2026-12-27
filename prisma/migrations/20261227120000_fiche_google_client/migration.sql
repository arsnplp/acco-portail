-- Espace Fiche Google : la fiche Google et ses avis appartiennent au client (avec ou sans site).
-- Table Review vide au moment de la migration : la colonne clientId obligatoire ne demande aucune reprise.
-- DropForeignKey
ALTER TABLE "Review" DROP CONSTRAINT "Review_siteId_fkey";

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "googleLocationId" TEXT,
ADD COLUMN     "reviewAverage" DOUBLE PRECISION,
ADD COLUMN     "reviewTotal" INTEGER,
ADD COLUMN     "reviewsSyncedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "clientId" TEXT NOT NULL,
ALTER COLUMN "siteId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "Review_clientId_publishedAt_idx" ON "Review"("clientId", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Review_clientId_externalId_key" ON "Review"("clientId", "externalId");

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site"("id") ON DELETE SET NULL ON UPDATE CASCADE;
