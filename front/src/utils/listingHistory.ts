import type { HistoryChange, HistoryEntry } from "@/types/listingHistory";
import { LISTING_STATUS_LABELS, formatPrice } from "@/utils/listingLabels";
import type { ListingStatus } from "@/types/listing";

const FIELD_LABELS: Record<string, string> = {
  title: "Titre",
  price: "Prix",
  year: "Année",
  mileage: "Kilométrage",
  modelId: "Modèle",
  categoryId: "Catégorie",
  fuelType: "Carburant",
  transmission: "Boîte",
  power: "Puissance",
  doors: "Portes",
  color: "Couleur",
  euroNorm: "Norme Euro",
  co2: "CO₂",
  hasCarPass: "Car-Pass",
  warrantyMonths: "Garantie (mois)",
  warrantyKind: "Type de garantie",
  description: "Description",
  warrantyNotes: "Conditions de garantie",
  equipment: "Équipements",
  warrantyCoverage: "Éléments couverts",
  warrantyCustom: "Autres éléments couverts",
};

function show(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "price") return formatPrice(Number(value));
  if (field === "mileage") return `${Number(value).toLocaleString("fr-BE")} km`;
  if (field === "hasCarPass") return value ? "oui" : "non";
  if (field === "status") return LISTING_STATUS_LABELS[value as ListingStatus] ?? String(value);
  return String(value);
}

/** « Prix : 25 000 € → 23 900 € », « Description modifiée »… */
export function describeChange(change: HistoryChange): string {
  const label = change.field === "status" ? "Statut" : (FIELD_LABELS[change.field] ?? change.field);
  if ("from" in change || "to" in change) {
    return `${label} : ${show(change.field, change.from)} → ${show(change.field, change.to)}`;
  }
  return `${label} : mis à jour`;
}

/** One line for the timeline: what happened, with the details of the changes. */
export function describeEntry(entry: HistoryEntry): { title: string; details: string[] } {
  switch (entry.action) {
    case "created":
      return { title: "Annonce créée", details: [] };
    case "deleted":
      return { title: "Annonce supprimée", details: [] };
    case "status":
      return { title: "Statut modifié", details: entry.changes.map(describeChange) };
    default:
      return {
        title: entry.changes.length > 0 ? "Annonce modifiée" : "Annonce enregistrée sans changement",
        details: entry.changes.map(describeChange),
      };
  }
}
