import { describe, expect, it } from "vitest";
import { listingSummary, searchAlertEmail } from "./searchAlertTemplates";

const listing = { title: "BMW X3 <M Sport>", price: 29_900, year: 2019, mileage: 85_000 };

describe("searchAlertEmail", () => {
  it("formats the summary in the customer's language", () => {
    expect(listingSummary(listing, "fr")).toMatch(/^29\s900\s€ · 2019 · 85\s000 km$/);
    expect(listingSummary(listing, "en")).toBe("€29,900 · 2019 · 85,000 km");
  });

  it("links to the listing, says how to stop the alerts and escapes the HTML", () => {
    const mail = searchAlertEmail({
      to: "client@example.com",
      firstName: "Alice",
      locale: "nl",
      company: "BrabusCars",
      listing,
      link: "https://brabuscars.be/nl/annonces/7-bmw-x3",
      manageLink: "https://brabuscars.be/nl/mon-compte#alertes",
    });
    expect(mail.to).toBe("client@example.com");
    expect(mail.subject).toContain("BMW X3");
    expect(mail.text).toContain("https://brabuscars.be/nl/annonces/7-bmw-x3");
    expect(mail.text).toContain("https://brabuscars.be/nl/mon-compte#alertes");
    expect(mail.html).toContain("BMW X3 &lt;M Sport&gt;");
    expect(mail.html).not.toContain("<M Sport>");
    expect(mail.html).toContain("De wagen bekijken");
  });
});
