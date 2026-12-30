-- Invitations : distinguer la tentative d'envoi (createdAt) de l'envoi accepté par Resend (envoyeAt).
-- Les invitations existantes gardent envoyeAt vide : leur envoi n'a jamais été confirmé.
ALTER TABLE "Invitation" ADD COLUMN "envoyeAt" TIMESTAMP(3),
ADD COLUMN "erreurEnvoi" TEXT;
