-- Formulaires des sites : tous les champs envoyés sont gardés (date, adresse, prestation…).
ALTER TABLE "ContactRequest" ADD COLUMN "champs" JSONB;
