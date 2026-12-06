import type { routes } from "~/server/db/schema";

/** ルートの閲覧可否を判定する。現在は認証済みの所有者だけが閲覧できる。 */
export function canViewRoute(
  route: Pick<typeof routes.$inferSelect, "createdById">,
  userId: string | null | undefined,
): boolean {
  return userId != null && route.createdById === userId;
}
