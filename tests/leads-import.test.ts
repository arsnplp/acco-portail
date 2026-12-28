import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { colonnePour, convertirLignes, lireCsv, lireXlsx } from "@/lib/leads/import";

describe("import de liste de leads", () => {
  it("reconnaît les colonnes sous plusieurs noms, avec ou sans accents", () => {
    expect(colonnePour("Société")).toBe("Entreprise");
    expect(colonnePour("RAISON SOCIALE")).toBe("Entreprise");
    expect(colonnePour("Tel")).toBe("Téléphone");
    expect(colonnePour("Téléphone")).toBe("Téléphone");
    expect(colonnePour("Portable")).toBe("Téléphone");
    expect(colonnePour("E-mail")).toBe("Email");
    expect(colonnePour("Site internet")).toBe("Site web");
    expect(colonnePour("Gérant")).toBe("Dirigeant");
    expect(colonnePour("Couleur préférée")).toBeNull();
  });

  it("devine le séparateur du CSV (« ; » d'Excel français, « , ») et gère les guillemets", () => {
    expect(lireCsv("Nom;Tel\nChez Paul;06 12 34 56 78\n")).toEqual([["Nom", "Tel"], ["Chez Paul", "06 12 34 56 78"]]);
    expect(lireCsv('\uFEFFNom,Ville\n"Dupont, fils",Aix\n')).toEqual([["Nom", "Ville"], ["Dupont, fils", "Aix"]]);
  });

  it("convertit les lignes, ignore celles sans nom et complète le site web", () => {
    const r = convertirLignes([["Société", "Tel", "Portable", "Site", "Note", "Divers"], ["Chez Paul", "", "0612345678", "chezpaul.fr", "4,5", "x"], ["", "0600000000", "", "", "", ""], ["Bar Nord", "0442000000", "0611111111", "", "", ""]], "Import (test.csv)");
    expect(r.lignes).toHaveLength(2);
    expect(r.sansNom).toBe(1);
    expect(r.ignorees).toEqual(["Divers"]);
    expect(r.lignes[0]).toMatchObject({ Entreprise: "Chez Paul", "Téléphone": "0612345678", "Site web": "https://chezpaul.fr", "Note Google": 4.5, _source: "Import (test.csv)", _presence: null });
    expect(r.lignes[1]).toMatchObject({ "Téléphone": "0442000000", _presence: "sans site" }); // la première colonne téléphone remplie l'emporte
  });

  it("prend la première colonne non reconnue comme nom d'entreprise s'il n'y en a pas", () => {
    const r = convertirLignes([["Prospect", "Ville"], ["Garage Martin", "Aix"]], "Import");
    expect(r.lignes[0]).toMatchObject({ Entreprise: "Garage Martin", Ville: "Aix" });
  });

  it("lit un fichier Excel (liens et nombres compris)", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Feuille 1");
    ws.addRow(["Entreprise", "Téléphone", "Site web", "Avis"]);
    ws.addRow(["Fleurs & Co", "0612345678", { text: "fleurs.fr", hyperlink: "https://fleurs.fr" }, 12]);
    const rows = await lireXlsx(await wb.xlsx.writeBuffer() as ArrayBuffer);
    const r = convertirLignes(rows, "Import");
    expect(r.lignes[0]).toMatchObject({ Entreprise: "Fleurs & Co", "Téléphone": "0612345678", "Site web": "https://fleurs.fr", "Avis Google": 12 });
  });
});
