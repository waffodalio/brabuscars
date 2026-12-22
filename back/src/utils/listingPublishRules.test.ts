import { describe, expect, it } from "vitest";
import { publishProblem } from "./listingPublishRules";

describe("publishProblem", () => {
  it("refuses a listing without any photo", () => {
    expect(publishProblem({ photoCount: 0 })).toMatch(/at least one photo/);
  });

  it("accepts a listing with one photo or more", () => {
    expect(publishProblem({ photoCount: 1 })).toBeNull();
    expect(publishProblem({ photoCount: 8 })).toBeNull();
  });
});
