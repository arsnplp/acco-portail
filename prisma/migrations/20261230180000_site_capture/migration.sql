-- Capture automatique du haut du site, affichée dans l'espace client.
ALTER TABLE "Site" ADD COLUMN "capturePath" TEXT;
ALTER TABLE "Site" ADD COLUMN "captureUrl" TEXT;
ALTER TABLE "Site" ADD COLUMN "captureAt" TIMESTAMP(3);
