/* eslint-disable @next/next/no-img-element */
import { CalendarIcon, CheckIcon, ChevronRight, ClipboardListIcon, ClockIcon, ContactIcon, GiftIcon } from "lucide-react";
import type { ReferralStatus } from "@prisma/client";
import { requireClientContext } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Page } from "@/components/page";
import { MoreList } from "@/components/ui/more-list";
import { BackLink } from "@/components/ui/back-link";
import { RubriqueDa2 } from "@/components/client/da2-ui";
import { RecommendForm } from "./recommend-form";
import { fmtDateShort } from "@/lib/format";

export const metadata = { title: "Recommandations" };

/** Pastille d'état d'une recommandation (couleurs ACCO : bleu = en cours, jaune = contactée, vert = signée). */
const ETATS: Record<ReferralStatus, { label: string; cls: string; icon: typeof ClockIcon }> = {
  ENVOYEE: { label: "En cours", cls: "bg-surface-2 text-blue", icon: ClockIcon },
  CONTACTEE: { label: "Contactée", cls: "bg-[#fdefb4] text-[#7a5a00]", icon: CalendarIcon },
  SIGNEE: { label: "Signé !", cls: "bg-[#d3f4e0] text-[#0c7a3f]", icon: CheckIcon },
  RECOMPENSE_VALIDEE: { label: "Récompense validée", cls: "bg-[#d3f4e0] text-[#0c7a3f]", icon: GiftIcon },
};
const COULEURS = ["#2e6bff", "#ea3b3b", "#f6c90e", "#19c76a"];

export default async function RecommandationsPage() {
  const { client } = await requireClientContext();
  const [referrals, reward] = await Promise.all([
    prisma.referral.findMany({ where: { referrerClientId: client.id }, orderBy: { createdAt: "desc" }, include: { referred: { select: { name: true } } } }),
    prisma.setting.findUnique({ where: { key: "referral_reward_label" } }),
  ]);
  const recompense = reward?.value?.trim() || "1 mois offert";
  const enCours = referrals.filter((r) => r.status === "ENVOYEE" || r.status === "CONTACTEE").length;

  return (
    <Page className="pt-2">
      {/* En-tête : titre, accroche surlignée en jaune, portrait sur un demi-disque bleu. */}
      <div className="relative -mx-4 mb-4 overflow-hidden px-4">
        <span aria-hidden className="absolute -right-6 top-9 h-[230px] w-[230px] rounded-full bg-blue" />
        <img src="/bannieres/portrait-reco.png" alt="" aria-hidden width={700} height={466} className="pointer-events-none absolute -right-10 top-8 w-[250px] select-none" />
        <span aria-hidden className="absolute right-[26px] top-[106px] h-5 w-[3px] rotate-[20deg] rounded-full bg-white" />
        <span aria-hidden className="absolute right-[14px] top-[122px] h-5 w-[3px] rotate-[55deg] rounded-full bg-white" />
        <span aria-hidden className="absolute right-[12px] top-[146px] h-[3px] w-5 rotate-[-10deg] rounded-full bg-white" />
        <h1 className="relative text-[34px] font-extrabold leading-none tracking-[-0.03em] text-title">Recommandations</h1>
        <p className="relative mt-3 max-w-[58%] text-[19px] font-bold leading-[1.3] tracking-[-0.01em] text-title">Un commerce de votre entourage <span className="bg-[#fdefb4] px-1 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">a besoin d’un site ?</span></p>
        <span aria-hidden className="relative mt-3 block h-[3px] w-10 rounded-full bg-title" />
        <div className="relative mb-2 mt-3"><BackLink fallback="/compte" label="Mon compte" /></div>
      </div>

      {/* Carte récompense. */}
      <div className="relative mb-6 overflow-hidden rounded-[22px] border-2 border-green bg-surface p-4 pl-28">
        <span aria-hidden className="absolute -right-10 -top-12 size-[110px] rounded-full bg-[#d3f4e0]" />
        <span aria-hidden className="absolute -bottom-12 -left-10 size-[110px] rounded-full bg-[#d3f4e0]" />
        <span aria-hidden className="absolute right-[52px] top-[22px] h-5 w-[3px] rotate-[-25deg] rounded-full bg-green" />
        <span aria-hidden className="absolute right-[38px] top-[30px] h-5 w-[3px] rotate-[-55deg] rounded-full bg-green" />
        <span aria-hidden className="absolute left-[88px] top-[18px] h-5 w-[3px] rotate-[25deg] rounded-full bg-yellow" />
        <span aria-hidden className="absolute left-[100px] top-[28px] h-4 w-[3px] rotate-[55deg] rounded-full bg-yellow" />
        <GiftIcon aria-hidden size={72} strokeWidth={1.9} className="absolute left-5 top-1/2 -translate-y-1/2 text-green" />
        <p className="relative inline-flex rounded-full bg-yellow px-3 py-1 text-[11px] font-bold uppercase tracking-[1.5px] text-title">Votre récompense</p>
        <p className={`relative mt-1 font-extrabold leading-none tracking-[-0.03em] text-title ${recompense.length > 14 ? "text-[24px]" : "text-[38px]"}`}>{recompense}</p>
        <span aria-hidden className="relative mt-1.5 block h-[4px] w-[150px] rounded-full bg-green [transform:rotate(-2deg)]" />
        <p className="relative mt-2 text-[14px] leading-snug text-text">Pour chaque recommandation qui signe avec ACCO.</p>
      </div>

      <RubriqueDa2 icon={ContactIcon}>Ou donnez-nous un contact</RubriqueDa2>
      <RecommendForm />

      <h2 className="mb-3 mt-7 flex items-center gap-3 text-[22px] font-extrabold text-title">
        <ClipboardListIcon size={24} strokeWidth={1.8} className="shrink-0" aria-hidden /> Vos recommandations
        {enCours > 0 && <span className="rounded-full bg-yellow px-2.5 py-0.5 text-[12px] font-bold text-title">{enCours} en cours</span>}
      </h2>
      {referrals.length === 0 ? <p className="text-[15px] text-text">Aucune pour le moment. Votre première recommandation apparaîtra ici avec son avancement.</p> : (
        <MoreList title="Vos recommandations" limit={4} className="grid gap-2.5" items={referrals.map((r, i) => {
            const nom = r.contactName ?? r.referred?.name ?? "Via votre lien";
            const e = ETATS[r.status]; const I = e.icon;
            return (
              <div key={r.id} className="flex items-center gap-3 rounded-[22px] bg-surface p-2.5 pr-3 shadow-[0_2px_14px_rgba(17,17,17,0.05)]">
                <span className="flex size-[60px] shrink-0 items-center justify-center rounded-[14px] text-[20px] font-extrabold text-white" style={{ background: COULEURS[i % COULEURS.length] }}>{nom.trim().slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-extrabold leading-tight text-title">{nom}</p>
                  <p className="mt-0.5 text-[12.5px] text-text">Recommandé le {fmtDateShort(r.createdAt)}</p>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] font-bold ${e.cls}`}><I size={14} strokeWidth={2.4} /> {e.label}</span>
                <ChevronRight size={18} strokeWidth={2.2} className="shrink-0 text-title" />
              </div>
            );
          })} />
      )}
    </Page>
  );
}
