import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/ui/submit-button";
import { MAILS_ETAPE } from "@/lib/emails/acco";
import { MAILS_A_INTERRUPTEUR, cleAuto, reglagesMails } from "@/lib/mails-etape";
import { saveMailsEtape } from "./actions";

const apercu = (type: string) => <a href={`/admin/mails/apercu?type=${type}`} target="_blank" rel="noopener" className="underline hover:text-title">Aperçu</a>;

/**
 * Paramètres → Mails aux clients : pour chaque mail d'étape, envoi automatique (activé) ou sur clic (désactivé).
 * Désactivé, rien ne part tout seul : une tâche « Envoyer le mail » attend dans Tâches et sur la fiche du client.
 */
export async function MailsEtapeForm() {
  const [reglages, enAttente] = await Promise.all([reglagesMails(), prisma.tacheClient.count({ where: { statut: "A_FAIRE", source: { startsWith: "mail:" } } })]);
  return (
    <form action={saveMailsEtape} className="rounded-card border border-border bg-surface">
      <div className="border-b border-border px-4 py-3 text-xs text-text">
        <p><span className="font-semibold text-title">Activé</span> : le mail part tout seul à l’étape indiquée. <span className="font-semibold text-title">Désactivé</span> : rien ne part, une tâche « Envoyer le mail » apparaît dans Tâches et sur la fiche du client, avec un aperçu et un bouton d’envoi.</p>
        {enAttente > 0 && <p className="mt-1"><Link href="/admin/taches?vue=equipe&type=EMAIL" className="font-semibold text-yellow underline">{enAttente} mail{enAttente > 1 ? "s" : ""} en attente d’un clic</Link></p>}
      </div>
      <div className="divide-y divide-border">
        {MAILS_A_INTERRUPTEUR.map((t) => (
          <div key={t} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-strong">{MAILS_ETAPE[t].label}</p>
              <p className="text-xs text-text">{MAILS_ETAPE[t].quand} · {apercu(t)}</p>
            </div>
            <label className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center" title="Envoi automatique">
              <input type="checkbox" name={cleAuto(t)} defaultChecked={reglages[t]} aria-label={`Envoi automatique du mail « ${MAILS_ETAPE[t].label} »`} className="peer sr-only" />
              <span className="absolute inset-0 rounded-full border border-border bg-surface-2 transition-colors peer-checked:border-green peer-checked:bg-green" />
              <span className="absolute left-0.5 size-5 rounded-full bg-text transition-transform peer-checked:translate-x-5 peer-checked:bg-bg" />
            </label>
          </div>
        ))}
        <div className="px-4 py-3">
          <p className="text-sm font-medium text-text-strong">{MAILS_ETAPE.maquette.label}</p>
          <p className="text-xs text-text">{MAILS_ETAPE.maquette.quand}. Pas d’interrupteur : rien ne part sans cette confirmation. · {apercu("maquette")}</p>
        </div>
        <div className="px-4 py-3">
          <p className="text-sm font-medium text-text-strong">{MAILS_ETAPE.demande_avis.label}</p>
          <p className="text-xs text-text">{MAILS_ETAPE.demande_avis.quand}. · {apercu("demande_avis")}</p>
        </div>
        <div className="px-4 py-3">
          <p className="text-sm font-medium text-text-strong">{MAILS_ETAPE.espace_client.label}</p>
          <p className="text-xs text-text">{MAILS_ETAPE.espace_client.quand} (fiche client → onglet Compte). À la signature d’un contrat, il part seul uniquement si « Espace client : accès automatique » est activé dans les clés et services plus bas. · {apercu("espace_client")}</p>
        </div>
      </div>
      <div className="p-4"><SubmitButton size="sm" variant="secondary">Enregistrer</SubmitButton></div>
    </form>
  );
}
