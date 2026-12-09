import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { COLONNES, ficheGoogle, type LeadRow } from "@/lib/leads/colonnes";

/** Export de TOUS les leads du coffre (générés et importés, toutes listes confondues) au format CSV, qui s'ouvre dans Excel. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role === "CLIENT" || !can(user, "pilotage")) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const leads = await prisma.lead.findMany({
    orderBy: [{ createdAt: "desc" }],
    select: { donnees: true, createdAt: true, prospectId: true, liste: { select: { secteur: true, region: true } } },
  });
  const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const date = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });
  const lines = [
    ["Liste", "Ajouté le", "Envoyé dans le CRM", ...COLONNES, "Source"].join(";"),
    ...leads.map((l) => {
      const d = l.donnees as LeadRow;
      return [cell(`${l.liste.secteur} · ${l.liste.region}`), cell(date(l.createdAt)), l.prospectId ? "Oui" : "Non", ...COLONNES.map((c) => cell(c === "Fiche Google" ? ficheGoogle(d)?.url : d[c])), cell(d._source)].join(";");
    }),
  ];
  const jour = new Date().toISOString().slice(0, 10);
  return new NextResponse("﻿" + lines.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="Tous_les_leads_${jour}.csv"` } });
}
