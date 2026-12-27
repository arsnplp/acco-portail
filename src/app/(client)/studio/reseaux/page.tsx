/* eslint-disable @next/next/no-img-element */
import { CalendarIcon, MegaphoneIcon } from "lucide-react";
import { requireClientContext } from "@/lib/auth";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { signedUrl } from "@/lib/storage";
import { fmtDate } from "@/lib/format";
import { RESEAU_LABEL, lireReseaux, type Post } from "@/lib/reseaux";
import { ProposerIdee, ValidationPost } from "./forms";

export const metadata = { title: "Mes réseaux sociaux" };

async function Visuel({ post }: { post: Post }) {
  if (!post.visuel) return null;
  const url = await signedUrl("documents", post.visuel.path, 3600);
  if (!url) return null;
  return post.visuel.type.startsWith("video/")
    ? <video src={url} controls className="mb-3 w-full rounded-[14px]" />
    : <img src={url} alt="" className="mb-3 w-full rounded-[14px] object-cover" />;
}

const Infos = ({ p }: { p: Post }) => <p className="mb-2 text-[12px] font-semibold uppercase tracking-[1.5px] text-text">{p.reseaux.map((r) => RESEAU_LABEL[r]).join(" · ")}{p.prevuLe ? ` · ${fmtDate(new Date(p.prevuLe))}` : ""}</p>;

/** Studio → Mes réseaux sociaux : les posts préparés par l'équipe (à valider, prévus, publiés) et les idées du client. */
export default async function ReseauxClientPage() {
  const { client } = await requireClientContext();
  const e = await lireReseaux(client.id);
  const aValider = e.posts.filter((p) => p.statut === "A_VALIDER").sort((a, b) => (a.prevuLe ?? "9").localeCompare(b.prevuLe ?? "9"));
  const enCours = e.posts.filter((p) => p.statut === "A_MODIFIER" || p.statut === "PRET" || p.statut === "A_PREPARER").sort((a, b) => (a.prevuLe ?? "9").localeCompare(b.prevuLe ?? "9"));
  const publies = e.posts.filter((p) => p.statut === "PUBLIE").sort((a, b) => (b.publieLe ?? "").localeCompare(a.publieLe ?? "")).slice(0, 12);
  const rien = !aValider.length && !enCours.length && !publies.length;
  return (
    <Page title="Mes réseaux sociaux." subtitle="Les publications préparées par votre équipe ACCO.">
      <div className="-mt-4 mb-4"><BackLink fallback="/studio" label="Studio" /></div>
      {rien && <Empty icon={MegaphoneIcon} title="Vos publications arrivent" text="Votre équipe ACCO prépare vos posts ici. Vous pourrez les relire et les valider avant qu’ils soient publiés." />}
      {aValider.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 text-[20px] font-extrabold text-title">À valider ({aValider.length})</h2>
          <div className="grid gap-4">{aValider.map((p) => <Card key={p.id} className="p-3"><Visuel post={p} /><Infos p={p} /><p className="whitespace-pre-line text-[15px] leading-relaxed text-title">{p.texte}</p><ValidationPost id={p.id} /></Card>)}</div>
        </section>
      )}
      {enCours.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 text-[20px] font-extrabold text-title">Prévus</h2>
          <Card className="divide-y divide-border p-0">{enCours.map((p) => <div key={p.id} className="flex items-start gap-3 px-4 py-3"><CalendarIcon size={16} className="mt-0.5 shrink-0 text-text" aria-hidden /><div className="min-w-0"><p className="line-clamp-2 text-[14px] text-title">{p.texte}</p><p className="mt-0.5 text-[12px] text-text">{p.prevuLe ? fmtDate(new Date(p.prevuLe)) : "Date à venir"} · {p.statut === "PRET" ? "validé, prêt à publier" : p.statut === "A_MODIFIER" ? "en cours de modification" : "en préparation"}</p></div></div>)}</Card>
        </section>
      )}
      {publies.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-3 text-[20px] font-extrabold text-title">Publiés</h2>
          <Card className="divide-y divide-border p-0">{publies.map((p) => <div key={p.id} className="px-4 py-3"><p className="line-clamp-2 text-[14px] text-title">{p.texte}</p><p className="mt-0.5 text-[12px] text-text">{p.reseaux.map((r) => RESEAU_LABEL[r]).join(", ")} · publié le {p.publieLe ? fmtDate(new Date(p.publieLe)) : ""}</p></div>)}</Card>
        </section>
      )}
      <Card><h3 className="text-lg font-bold text-title">Une idée de publication ?</h3><p className="mt-1 text-sm text-text">Une promo, un événement, une nouveauté : dites-le à votre équipe, elle l’ajoute au planning.</p><ProposerIdee /></Card>
    </Page>
  );
}
