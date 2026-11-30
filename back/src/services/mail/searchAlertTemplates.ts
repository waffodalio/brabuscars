import type { FrontLocale } from "../../dto/auth.dto";
import type { MailMessage } from "./mailer";
import { render, type Copy } from "./templates";

const INTL: Record<FrontLocale, string> = { fr: "fr-BE", en: "en-GB", nl: "nl-BE" };

export interface AlertListing {
  title: string;
  price: number;
  year: number;
  mileage: number;
}

/** « 29 900 € · 2019 · 85 000 km » in the customer's language. */
export function listingSummary(listing: AlertListing, locale: FrontLocale): string {
  const intl = INTL[locale];
  const price = new Intl.NumberFormat(intl, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(
    listing.price,
  );
  const km = new Intl.NumberFormat(intl).format(listing.mileage);
  return `${price} · ${listing.year} · ${km} km`;
}

/**
 * A newly published listing matches one of the customer's saved searches.
 * The link opens the listing; the footer says where to stop the alerts.
 */
export function searchAlertEmail(p: {
  to: string;
  firstName: string;
  locale: FrontLocale;
  company: string;
  listing: AlertListing;
  link: string;
  manageLink: string;
}): MailMessage {
  const summary = listingSummary(p.listing, p.locale);
  const copies: Record<FrontLocale, Copy> = {
    fr: {
      subject: `${p.company} — Nouveau véhicule pour votre alerte : ${p.listing.title}`,
      greeting: (name) => `Bonjour ${name},`,
      paragraphs: [
        "Un véhicule qui correspond à votre alerte de recherche vient d'être mis en vente :",
        `${p.listing.title} — ${summary}`,
      ],
      button: "Voir le véhicule",
      footer: `Vous recevez cet e-mail car vous avez créé une alerte sur ${p.company}. Pour la modifier ou la supprimer : ${p.manageLink}`,
    },
    en: {
      subject: `${p.company} — New car for your alert: ${p.listing.title}`,
      greeting: (name) => `Hello ${name},`,
      paragraphs: [
        "A car matching your search alert has just been put up for sale:",
        `${p.listing.title} — ${summary}`,
      ],
      button: "See the car",
      footer: `You receive this e-mail because you created an alert on ${p.company}. To change or delete it: ${p.manageLink}`,
    },
    nl: {
      subject: `${p.company} — Nieuwe wagen voor uw zoekmelding: ${p.listing.title}`,
      greeting: (name) => `Hallo ${name},`,
      paragraphs: [
        "Er is net een wagen te koop gezet die overeenkomt met uw zoekmelding:",
        `${p.listing.title} — ${summary}`,
      ],
      button: "De wagen bekijken",
      footer: `U ontvangt deze e-mail omdat u een zoekmelding hebt aangemaakt op ${p.company}. Wijzigen of verwijderen: ${p.manageLink}`,
    },
  };
  return render(p.to, copies[p.locale], p.firstName, p.link);
}
