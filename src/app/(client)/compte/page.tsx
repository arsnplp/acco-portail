import { quitterEspaceClient } from "@/app/apercu/actions";
import { LogOut, Star } from "lucide-react";
import { requireClientContext, displayName } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { MoreList } from "@/components/ui/more-list";
import { LogoClient } from "@/components/ui/logo-client";
import { LogoClientForm, OptOutForm } from "./forms";
import { Badge } from "@/components/ui/badge";
import { fmtPrice, fmtDate } from "@/lib/format";
import { CompanyForm, ProfileForm, NotificationPrefsForm } from "./forms";
import { switchClient } from "./actions";
import { EnablePush } from "@/components/push/enable-push";
import { EnTeteDa2, RubriqueDa2, CarteDa2, LigneDa2, PILULE } from "@/components/client/da2-ui";
import { ArrowLeftRightIcon, BellIcon, ChartNoAxesColumnIcon, CreditCardIcon, FileTextIcon, FileMinusIcon, HandshakeIcon, HistoryIcon, LifeBuoyIcon, LightbulbIcon, MegaphoneIcon, StarIcon, StoreIcon, UserIcon } from "lucide-react";

export const metadata = { title: "Mon compte" };

export default async function ComptePage() {
  const { user, client, membership, apercu } = await requireClientContext();
  const isOwner = membership.role === "OWNER";
  const [subs, docCount, prefs, reviewUrl, optOut] = await Promise.all([
    prisma.subscription.findMany({ where: { clientId: client.id, status: "ACTIF" }, include: { site: { select: { name: true } } }, orderBy: { startedAt: "asc" } }),
    prisma.document.count({ where: { clientId: client.id, kind: { not: "FACTURE" } } }),
    prisma.notificationPreference.findUnique({ where: { userId: user.id } }),
    prisma.setting.findUnique({ where: { key: "google_review_url" } }),
    prisma.prospectContact.findFirst({ where: { email: { equals: user.email, mode: "insensitive" }, OR: [{ clientId: client.id }, { prospect: { clientId: client.id } }], optOutCommercial: true }, select: { id: true } }),
  ]);

  return (
    <Page>
      <EnTeteDa2 titre="Mon compte" sousTitre={apercu ? client.name : displayName(user)} />

      {!apercu && user.memberships.length > 1 && (
        <>
          <RubriqueDa2 icon={ArrowLeftRightIcon}>Entreprise affichée</RubriqueDa2>
          <div className="grid gap-2">
            {user.memberships.map((m) => (
              <form key={m.clientId} action={switchClient.bind(null, m.clientId)}>
                <button className={`flex w-full items-center justify-between rounded-[22px] bg-surface px-4 py-3 text-left shadow-[0_2px_14px_rgba(17,17,17,0.05)] ${m.clientId === client.id ? "ring-2 ring-title" : ""}`}>
                  <span className="font-bold text-title">{m.client.name}</span>
                  {m.clientId === client.id && <Badge tone="green">Affichée</Badge>}
                </button>
              </form>
            ))}
          </div>
        </>
      )}

      <RubriqueDa2 icon={StoreIcon}>Entreprise</RubriqueDa2>
      <CarteDa2 className="mb-3 p-3.5">
        <div className="flex items-center gap-4">
          <LogoClient id={client.id} name={client.name} logo={client.logoMiniPath} size={56} />
          <span className="h-14 w-px bg-border" aria-hidden />
          <LogoClientForm editable={isOwner} hasLogo={!!client.logoMiniPath} />
        </div>
      </CarteDa2>
      <CompanyForm client={{ name: client.name, address: client.address, phone: client.phone, email: client.email }} editable={isOwner} />

      <RubriqueDa2 icon={HistoryIcon}>Suivi</RubriqueDa2>
      <div className="grid gap-3">
        <LigneDa2 href="/historique" icon={ChartNoAxesColumnIcon} titre="Historique" texte="Tout ce que nous avons fait pour vous, mois par mois" />
        <LigneDa2 href="/conseils" icon={LightbulbIcon} titre="Conseils" texte="Vos prochaines actions pour faire venir des clients" />
        <LigneDa2 href="/difficultes" icon={LifeBuoyIcon} titre="Signaler une difficulté" texte="Un problème ? On le suit jusqu’à la résolution" />
      </div>

      <RubriqueDa2 icon={FileTextIcon}>Documents</RubriqueDa2>
      <LigneDa2 href="/compte/documents" icon={FileMinusIcon} titre="Contrats, devis et documents signés" texte={`${docCount} document${docCount > 1 ? "s" : ""}`} teinte="bleu" coin="bleu" />

      <RubriqueDa2 icon={CreditCardIcon}>Abonnements et modules</RubriqueDa2>
      {subs.length === 0 ? (
        <CarteDa2 coin="bleu" className="bg-transparent p-4 shadow-none"><p className="text-[16px] text-text">Aucun abonnement actif.</p></CarteDa2>
      ) : (
        <MoreList title="Abonnements" limit={3} className="grid gap-3" items={subs.map((s) => (
          <CarteDa2 key={s.id} coin="bleu" className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[17px] font-extrabold text-title">{s.label}</p>
                <p className="text-[13px] text-text">{s.site?.name ? `${s.site.name} · ` : ""}{fmtPrice(s.priceCents)}{s.billing === "MENSUEL" ? " / mois" : ""}{s.commitmentEndsAt ? ` · engagé jusqu’au ${fmtDate(s.commitmentEndsAt)}` : ""}</p>
              </div>
              <Badge tone="green">Actif</Badge>
            </div>
          </CarteDa2>
        ))} />
      )}

      <RubriqueDa2 icon={HandshakeIcon}>Recommandations</RubriqueDa2>
      <LigneDa2 href="/compte/recommandations" icon={MegaphoneIcon} titre="Recommander Acco" texte="Votre lien à partager, vos recommandations et leur avancement." teinte="jaune" coin="jaune" />

      <RubriqueDa2 icon={StarIcon}>Noter Acco</RubriqueDa2>
      <CarteDa2 coin="vert" className="p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-[15px] leading-snug text-text">Un avis sur Google nous aide énormément. Merci !</p>
          <a href={reviewUrl?.value ?? "#"} target="_blank" rel="noreferrer" className={`${PILULE} h-10 shrink-0 px-3.5 text-[14px]`}><Star size={16} strokeWidth={2} /> Laisser un avis</a>
        </div>
      </CarteDa2>

      {apercu ? (
        <form action={quitterEspaceClient} className="mt-10">
          <button type="submit" className={`${PILULE} w-full`}><LogOut size={18} strokeWidth={1.9} /> Revenir à la fiche client</button>
        </form>
      ) : (<>
      <RubriqueDa2 icon={UserIcon}>Vous</RubriqueDa2>
      <ProfileForm user={{ firstName: user.firstName, lastName: user.lastName, email: user.email }} />

      <RubriqueDa2 icon={BellIcon}>Notifications</RubriqueDa2>
      <CarteDa2 className="mb-3 p-3"><EnablePush /></CarteDa2>
      <NotificationPrefsForm prefs={prefs} />
      <OptOutForm optOut={!!optOut} />

      <div className="mt-10 grid gap-3">
        <a href="/nouveau-mot-de-passe" className={`${PILULE} w-full`}>Changer mon mot de passe</a>
        <form action="/auth/deconnexion" method="post">
          <button type="submit" className={`${PILULE} w-full`}><LogOut size={18} strokeWidth={1.9} /> Se déconnecter</button>
        </form>
      </div>
      </>)}
    </Page>
  );
}
