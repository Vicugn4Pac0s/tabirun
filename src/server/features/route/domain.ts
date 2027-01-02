import type { routes } from "~/server/db/schema";

const DISTANCE_CATEGORY_MIN_METERS = {
  middle: 5_000,
  long: 10_000,
  extra_long: 20_000,
};

export type RouteDistanceCategory =
  | "short"
  | keyof typeof DISTANCE_CATEGORY_MIN_METERS;

/** Google Routes で計算済みの経路距離を区分する。境界値は上の区分に含める。 */
export function classifyRouteDistance(
  distanceMeters: number,
): RouteDistanceCategory {
  if (distanceMeters < DISTANCE_CATEGORY_MIN_METERS.middle) return "short";
  if (distanceMeters < DISTANCE_CATEGORY_MIN_METERS.long) return "middle";
  if (distanceMeters < DISTANCE_CATEGORY_MIN_METERS.extra_long) return "long";
  return "extra_long";
}

/** ルートの閲覧可否を判定する。現在は認証済みの所有者だけが閲覧できる。 */
export function canViewRoute(
  route: Pick<typeof routes.$inferSelect, "createdById">,
  userId: string | null | undefined,
): boolean {
  return userId != null && route.createdById === userId;
}
