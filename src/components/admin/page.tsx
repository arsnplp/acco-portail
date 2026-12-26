import { BackLink } from "@/components/ui/back-link";
import { PageHeader, type PhotoEntete } from "@/components/ui/page-header";

/** Page de l'équipe : en-tête de la charte ACCO V2 (sur-titre, grand titre, liseré quatre couleurs, photo facultative). */
export function AdminPage({ title, back, action, wide, subtitle, eyebrow, photo, sombre, children }: { title: React.ReactNode; back?: { href: string; label: string }; action?: React.ReactNode; wide?: boolean; subtitle?: React.ReactNode; eyebrow?: React.ReactNode | null; photo?: PhotoEntete; sombre?: boolean; children: React.ReactNode }) {
  return (
    <main className={`mx-auto w-full flex-1 px-4 py-6 lg:px-8 lg:py-8 ${wide ? "max-w-[1600px]" : "max-w-5xl"}`}>
      {back && <div className="mb-3"><BackLink fallback={back.href} label={back.label} /></div>}
      <PageHeader titre={title} sousTitre={subtitle} surTitre={eyebrow === undefined ? (back ? null : "Espace de travail") : eyebrow} actions={action} photo={photo} sombre={sombre} compact={!!back || !photo} />
      <div className="mt-6 lg:mt-8">{children}</div>
    </main>
  );
}
