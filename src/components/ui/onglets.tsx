import Link from "next/link";

/**
 * Design unique de l'app (maquette V5.5) — à réutiliser partout, ne pas recréer de variante :
 * - `Onglets` : sections d'une même page (onglets soulignés) ;
 * - `Bascule` : filtres / vues courtes (segment noir sur fond clair, comme Tâches / RDV).
 * Les liens remplacent l'entrée d'historique : « Retour » revient à la page d'avant, pas à l'onglet d'avant.
 */
export type ItemOnglet = { href: string; label: React.ReactNode; actif: boolean };

export function Onglets({ items, label, className = "" }: { items: ItemOnglet[]; label: string; className?: string }) {
  return (
    <nav className={`acco-client-tabs ${className}`} aria-label={label}>
      {items.map((i) => <Link replace scroll={false} key={i.href} href={i.href} aria-current={i.actif ? "page" : undefined} className={i.actif ? "active" : ""}>{i.label}</Link>)}
    </nav>
  );
}

export function Bascule({ items, label, className = "" }: { items: ItemOnglet[]; label: string; className?: string }) {
  return (
    <div className={`acco-task-switch inline-flex ${className}`} role="group" aria-label={label}>
      {items.map((i) => <Link replace scroll={false} key={i.href} href={i.href} aria-current={i.actif ? "true" : undefined} className={i.actif ? "chosen" : ""}>{i.label}</Link>)}
    </div>
  );
}
