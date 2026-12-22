/**
 * Showcase mode: a listing is the only record of the car, so it must show
 * at least one photo before it goes online. Returns why it can't be
 * published, or null.
 */
export function publishProblem(params: { photoCount: number }): string | null {
  return params.photoCount > 0
    ? null
    : "Add at least one photo before publishing this listing";
}
