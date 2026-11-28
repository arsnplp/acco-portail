import Link from "next/link";
import { MailIcon, PhoneIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LogoClient } from "@/components/ui/logo-client";
import { DEMANDE_STATUT, demandeKindLabel } from "@/lib/demandes-client";
import { fmtDayTime, teamName } from "@/lib/crm";
import { TraiterDemandeForm } from "@/app/admin/demandes/traiter-form";

export type DemandeRow = {
  id: string; kind: string; titre: string; detail: string | null; note: string | null; statut: keyof typeof DEMANDE_STATUT; createdAt: Date; traiteAt: Date | null;
  client: { id: string; name: string; logoMiniPath: string | null; phone: string | null; email: string | null };
  user: { firstName: string | null; lastName: string | null; email: string; phone?: string | null } | null;
  traitePar: { firstName: string | null; email: string } | null;
};

/** Liste des demandes faites par les clients depuis leur espace, avec appel, e-mail et traitement en ligne. */
export function DemandesListe({ items, avecClient = true, vide = "Aucune demande." }: { items: DemandeRow[]; avecClient?: boolean; vide?: string }) {
  if (items.length === 0) return <p className="text-sm text-text">{vide}</p>;
  const btn = "inline-flex h-8 items-center gap-1.5 rounded-card border border-border px-2.5 text-xs font-medium text-title hover:bg-surface-2";
  return (
    <ul className="grid gap-2">
      {items.map((d) => {
        const st = DEMANDE_STATUT[d.statut];
        const tel = d.client.phone ?? d.user?.phone ?? null;
        const mail = d.user?.email ?? d.client.email ?? null;
        const qui = d.user ? `${d.user.firstName ?? ""} ${d.user.lastName ?? ""}`.trim() || d.user.email : null;
        return (
          <li key={d.id} className={`rounded-card border bg-surface p-3 ${d.statut === "A_TRAITER" ? "border-pink/60" : "border-border"}`}>
            <div className="flex flex-wrap items-center gap-2">
              {avecClient && <Link href={`/admin/clients/${d.client.id}?onglet=demandes`} className="flex items-center gap-2 font-semibold text-title hover:underline"><LogoClient id={d.client.id} name={d.client.name} logo={d.client.logoMiniPath} size={22} /> {d.client.name}</Link>}
              <Badge tone="blue">{demandeKindLabel(d.kind)}</Badge>
              <Badge tone={st.tone}>{st.label}</Badge>
              <span className="ml-auto text-xs text-text">{fmtDayTime(d.createdAt)}{d.traitePar ? ` · ${teamName(d.traitePar)}` : ""}</span>
            </div>
            <p className="mt-1.5 font-medium text-title">{d.titre}</p>
            {d.detail && <p className="whitespace-pre-line text-sm text-text-strong">{d.detail}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {qui && <span className="text-xs text-text">Demandé par {qui}</span>}
              {tel && <a href={`tel:${tel.replace(/\s/g, "")}`} className={btn}><PhoneIcon size={13} /> {tel}</a>}
              {mail && <a href={`mailto:${mail}`} className={btn}><MailIcon size={13} /> {mail}</a>}
              {!tel && !mail && <span className="text-xs text-pink">Aucun téléphone ni e-mail sur la fiche client.</span>}
            </div>
            <TraiterDemandeForm id={d.id} statut={d.statut} note={d.note} />
          </li>
        );
      })}
    </ul>
  );
}
