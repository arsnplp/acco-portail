-- Invitations : suivi de la remise du mail d'accès chez Resend (remis, rejeté, indésirable, ouvert…).
ALTER TABLE "Invitation" ADD COLUMN "resendId" TEXT,
ADD COLUMN "livraison" TEXT,
ADD COLUMN "livraisonAt" TIMESTAMP(3);
