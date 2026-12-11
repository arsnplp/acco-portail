import Link from "next/link";
import { SparklesIcon } from "lucide-react";
import { quotaStudio, studioIaActif } from "@/lib/studio";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Compteur des générations du mois (Studio, Créer, Mes créations). Rien tant que la génération n'est pas activée. */
export async function QuotaStudio({ clientId, lien = false }: { clientId: string; lien?: boolean }) {
  if (!(await studioIaActif())) return null;
  const { quota, utilise, reste } = await quotaStudio(clientId);
  const prochain = MOIS[(new Date().getMonth() + 1) % 12];
  const part = quota > 0 ? Math.min(100, Math.round((utilise / quota) * 100)) : 100;
  const contenu = (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] font-extrabold text-title"><SparklesIcon size={16} aria-hidden /> {reste} création{reste > 1 ? "s" : ""} restante{reste > 1 ? "s" : ""}</p>
        <p className="shrink-0 text-xs text-text">{utilise} / {quota} ce mois-ci</p>
      </div>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={quota} aria-valuenow={utilise} aria-label="Créations utilisées ce mois-ci">
        <div className={`h-full rounded-full ${reste === 0 ? "bg-pink" : "bg-yellow"}`} style={{ width: `${part}%` }} />
      </div>
      <p className="mt-2 text-xs text-text">{reste === 0 ? `Vos créations reviennent le 1er ${prochain}. Votre équipe peut s’en charger d’ici là.` : `Générées avec votre DA, prêtes à télécharger. Compteur remis à zéro le 1er ${prochain}.`}</p>
    </>
  );
  const cls = "block rounded-[22px] bg-surface p-4 shadow-[0_2px_14px_rgba(17,17,17,0.05)]";
  return lien ? <Link href="/studio/creer" className={cls}>{contenu}</Link> : <div className={cls}>{contenu}</div>;
}
