import { prisma } from "@/lib/prisma";
import { AdminPage } from "@/components/admin/page";
import { Card, SectionTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { oauthConfigured, connectedGoogleEmail } from "@/lib/google-oauth";
import { listProperties } from "@/lib/google-search";
import { saveSettings, disconnectGoogleAction } from "./actions";
import { AGENCE_DEFAUT, CONTRAT_MODELE_DEFAUT, VARIABLES_CONTRAT } from "@/lib/contrat-modele";
import { FileSignatureIcon, SparklesIcon } from "lucide-react";
import { STUDIO_DEFAUTS } from "@/lib/studio";
import { ServicesForm } from "./services-form";
import { isGestionnaire, requireTeam } from "@/lib/auth";
import { secretsStatus, featureToggles } from "@/lib/settings";
import { KeyRoundIcon, Link2Icon, MailIcon, SettingsIcon } from "lucide-react";
import { MailsEtapeForm } from "./mails-form";
import { GOOGLE_MSG, MesParametres } from "./moi";
import { IaIntegrationsForm } from "./ia-form";
import { RDV_MODELE_DEFAUT } from "@/lib/rdv-modele";
import { can } from "@/lib/permissions";
import { BotIcon } from "lucide-react";

export const metadata = { title: "Paramètres" };

export default async function ParametresPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const admin = await requireTeam();
  const moi = <MesParametres user={admin} google={google} next="/admin/parametres" />;
  // IA et intégrations (00.6) : Bilel et Arsène (droit ia_admin). Clés API et Google de l'agence : gestionnaire seulement.
  const ia = can(admin, "ia_admin") ? <><SectionTitle icon={BotIcon}>IA et intégrations</SectionTitle><IaIntegrationsForm gestionnaire={isGestionnaire(admin)} /></> : null;
  if (!isGestionnaire(admin)) return <AdminPage title="Paramètres">{ia}{moi}</AdminPage>;

  const [settings, email, secrets, toggles] = await Promise.all([prisma.setting.findMany(), connectedGoogleEmail(), secretsStatus(), featureToggles()]);
  const get = (k: string) => settings.find((s) => s.key === k)?.value ?? "";
  const properties = email ? await listProperties() : [];
  const sites = email ? await prisma.site.findMany({ where: { status: "EN_LIGNE" }, select: { name: true, searchConsoleProp: true } }) : [];

  return (
    <AdminPage title="Paramètres">
      <SectionTitle icon={Link2Icon}>Google de l’agence (Search Console, fiche Google et emails du CRM)</SectionTitle>
      <Card className="space-y-3">
        {google && <p className={`text-sm ${google === "ok" ? "text-green" : "text-pink"}`}>{GOOGLE_MSG[google] ?? ""}</p>}
        {email ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-medium text-title">Connecté avec {email}</p><p className="text-xs text-text">{properties.length} propriété{properties.length > 1 ? "s" : ""} Search Console accessible{properties.length > 1 ? "s" : ""}.</p></div>
              <form action={disconnectGoogleAction}><SubmitButton variant="ghost" size="sm" pendingLabel="…">Déconnecter</SubmitButton></form>
            </div>
            {properties.length > 0 && (
              <ul className="grid gap-1 text-xs text-text-strong">
                {properties.map((p) => {
                  const linked = sites.find((s) => s.searchConsoleProp === p);
                  return <li key={p} className="flex items-center justify-between gap-2 rounded-sm border border-border px-3 py-1.5"><code>{p}</code>{linked ? <Badge tone="green">{linked.name}</Badge> : <span className="text-muted">non lié</span>}</li>;
                })}
              </ul>
            )}
            <p className="text-xs text-muted">Pour lier un site : Sites → le site → Propriété Search Console (la liste se propose toute seule), puis « Synchroniser ».</p>
            <p className="text-xs text-muted">Emails du CRM : les mails échangés avec un prospect depuis cette boîte apparaissent dans l’historique de sa fiche. Si la connexion date d’avant cette fonction, déconnectez puis reconnectez Google pour accorder la lecture de Gmail. Chaque membre de l’équipe peut aussi connecter son propre compte (section « Mon compte Google » plus bas).</p>
          </>
        ) : (
          <>
            <p className="text-sm text-text">Connectez le compte Google d’Acco qui a accès aux Search Console de vos clients. Les chiffres réels remplaceront les chiffres de démo.</p>
            {oauthConfigured() ? <Button href="/api/google/connect">Connecter Google</Button> : <p className="text-sm text-yellow">Renseignez GOOGLE_OAUTH_CLIENT_ID et GOOGLE_OAUTH_CLIENT_SECRET dans .env puis redémarrez.</p>}
          </>
        )}
      </Card>

      {ia}

      <SectionTitle icon={MailIcon}>Mails aux clients</SectionTitle>
      <MailsEtapeForm />

      <SectionTitle icon={KeyRoundIcon}>Clés API</SectionTitle>
      <ServicesForm secrets={secrets} toggles={toggles} googleConnected={Boolean(email)} />

      {moi}

      <SectionTitle icon={SettingsIcon}>Agence</SectionTitle>
      <form action={saveSettings} className="space-y-3 rounded-card border border-border bg-surface p-4">
        <Field label="Lien « Laisser un avis » sur la fiche Google d’Acco"><Input name="google_review_url" defaultValue={get("google_review_url")} placeholder="https://g.page/r/…/review" /></Field>
        <Field label="Récompense de parrainage"><Input name="referral_reward_label" defaultValue={get("referral_reward_label")} placeholder="1 mois d’abonnement offert" /></Field>
        <Field label="Modèle d’invitation de rendez-vous (Google Agenda)" hint="variables : {{prenom}} {{societe}} {{commercial}} {{lieu}}"><Textarea name="rdv_description_modele" defaultValue={get("rdv_description_modele") || RDV_MODELE_DEFAUT} className="min-h-40 text-sm" /></Field>
        <SubmitButton size="sm">Enregistrer</SubmitButton>
      </form>

      <SectionTitle icon={SparklesIcon}>Studio des clients (OpenAI)</SectionTitle>
      <form action={saveSettings} className="space-y-3 rounded-card border border-border bg-surface p-4">
        <p className="text-xs text-text">Le bouton « Générer avec ma DA » s’active dans Clés API → OpenAI. Chaque client a un quota de générations par mois (les erreurs et refus ne comptent pas). Modèles et qualité : laisser vide pour les valeurs par défaut.</p>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Générations par client et par mois"><Input name="studio_quota_mensuel" type="number" min={0} defaultValue={get("studio_quota_mensuel")} placeholder={String(STUDIO_DEFAUTS.quota)} /></Field>
          <Field label="Qualité des images" hint="low, medium ou high"><Input name="studio_qualite" defaultValue={get("studio_qualite")} placeholder={STUDIO_DEFAUTS.qualite} /></Field>
          <Field label="Modèle texte (directeur artistique)"><Input name="studio_modele_texte" defaultValue={get("studio_modele_texte")} placeholder={STUDIO_DEFAUTS.modeleTexte} /></Field>
          <Field label="Modèle image"><Input name="studio_modele_image" defaultValue={get("studio_modele_image")} placeholder={STUDIO_DEFAUTS.modeleImage} /></Field>
        </div>
        <SubmitButton size="sm">Enregistrer</SubmitButton>
      </form>

      <SectionTitle icon={FileSignatureIcon}>Contrats</SectionTitle>
      <form action={saveSettings} className="space-y-3 rounded-card border border-border bg-surface p-4">
        <p className="text-xs text-text">Identité de l’agence telle qu’elle figure sur les contrats, et texte des articles. Les prestations, montants et dates viennent du contrat ; le texte ci-dessous est repris tel quel dans le PDF.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Raison sociale"><Input name="agence_nom" defaultValue={get("agence_nom") || AGENCE_DEFAUT.nom} /></Field>
          <Field label="Forme juridique"><Input name="agence_forme" defaultValue={get("agence_forme") || AGENCE_DEFAUT.forme} /></Field>
          <Field label="SIRET"><Input name="agence_siret" defaultValue={get("agence_siret") || AGENCE_DEFAUT.siret} /></Field>
          <Field label="Adresse du siège"><Input name="agence_adresse" defaultValue={get("agence_adresse") || AGENCE_DEFAUT.adresse} /></Field>
          <Field label="Représentant (signataire Acco)"><Input name="agence_representant" defaultValue={get("agence_representant")} placeholder="Prénom Nom, Président" /></Field>
          <Field label="Email"><Input name="agence_email" defaultValue={get("agence_email") || AGENCE_DEFAUT.email} /></Field>
        </div>
        <Field label="Articles du contrat" hint="un article par « ## Titre » ; variables ci-dessous"><Textarea name="contrat_modele" defaultValue={get("contrat_modele") || CONTRAT_MODELE_DEFAUT} className="min-h-[28rem] font-mono text-xs" /></Field>
        <p className="text-[11px] leading-relaxed text-muted">{VARIABLES_CONTRAT.map(([v, l]) => `${v} ${l}`).join(" · ")} · {"{{fin_phrase}}"} « jusqu’au … » si fin connue · {"{{ponctuel_phrase}}"} « et des prestations ponctuelles de … » si ponctuel</p>
        <SubmitButton size="sm">Enregistrer</SubmitButton>
      </form>
    </AdminPage>
  );
}
