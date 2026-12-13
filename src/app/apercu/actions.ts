"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { APERCU_COOKIE, requireTeam } from "@/lib/auth";
import { requireClientAcces } from "@/lib/perimetre";

/** Ouvre l'espace du client tel qu'il le voit (membre de l'équipe, client de son périmètre). */
export async function ouvrirEspaceClient(clientId: string) {
  const me = await requireTeam();
  await requireClientAcces(me, clientId);
  (await cookies()).set(APERCU_COOKIE, clientId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 8 });
  redirect("/");
}

/** Quitte l'aperçu et revient sur la fiche du client. */
export async function quitterEspaceClient() {
  const store = await cookies();
  const clientId = store.get(APERCU_COOKIE)?.value;
  store.delete(APERCU_COOKIE);
  redirect(clientId ? `/admin/clients/${clientId}` : "/admin/clients");
}
