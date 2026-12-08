import { describe, expect, it } from "vitest";
import { isPrivatePath } from "./sessionEnd";

describe("isPrivatePath", () => {
  it("recognises the sections that need a session", () => {
    expect(isPrivatePath("/fr/admin")).toBe(true);
    expect(isPrivatePath("/en/admin/ventes/3")).toBe(true);
    expect(isPrivatePath("/nl/mon-compte")).toBe(true);
    expect(isPrivatePath("/fr/favoris")).toBe(true);
  });

  it("leaves the public pages alone", () => {
    expect(isPrivatePath("/fr")).toBe(false);
    expect(isPrivatePath("/fr/annonces")).toBe(false);
    expect(isPrivatePath("/fr/annonces/12-clio-4")).toBe(false);
    expect(isPrivatePath("/fr/connexion")).toBe(false);
    expect(isPrivatePath("/")).toBe(false);
  });
});
