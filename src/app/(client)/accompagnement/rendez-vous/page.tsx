import { requireClientContext } from "@/lib/auth";
import { addDays } from "@/lib/format";
import { Page } from "@/components/page";
import { BackLink } from "@/components/ui/back-link";
import { RdvForm } from "./form";

export const metadata = { title: "Prendre rendez-vous" };

/** Accompagnement → Prendre rendez-vous avec son conseiller (nouvelle DA : formes douces jaune et verte en fond). */
export default async function RendezVousPage() {
  await requireClientContext();
  const demain = addDays(1).toISOString().slice(0, 10);
  return (
    <Page className="relative pt-3">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -right-24 -top-16 size-[260px] rounded-full bg-[#fdefb4]/70" />
        <span className="absolute -bottom-10 -left-24 size-[220px] rounded-full bg-[#d3f4e0]/60" />
      </div>
      <div className="relative">
        <BackLink fallback="/accompagnement" label="Accompagnement" className="mb-4 !flex text-[17px] font-bold text-title" />
        <h1 className="whitespace-nowrap text-[31px] font-extrabold leading-none tracking-[-0.03em] text-title">Prendre rendez-vous.</h1>
        <p className="mt-3 text-[16px] leading-snug text-text">Un moment avec votre conseiller <strong className="font-semibold text-title">pour faire le point</strong>, poser vos questions ou <strong className="font-semibold text-title">avancer</strong> sur <strong className="font-semibold text-title">un projet</strong>.</p>
        <div className="mt-6"><RdvForm minDate={demain} /></div>
      </div>
    </Page>
  );
}
