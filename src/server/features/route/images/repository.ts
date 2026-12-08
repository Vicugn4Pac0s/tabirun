import "server-only";

import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { db } from "~/server/db";
import { routeImages, routes } from "~/server/db/schema";

/** 指定した所有ルートごとに、表示順の先頭画像のパスを1件返す。 */
export function findFirstRouteImages(
  database: Pick<typeof db, "selectDistinctOn">,
  userId: string,
  routeIds: number[],
) {
  return database
    .selectDistinctOn([routeImages.routeId], {
      routeId: routeImages.routeId,
      storagePath: routeImages.storagePath,
    })
    .from(routeImages)
    .innerJoin(routes, eq(routeImages.routeId, routes.id))
    .where(
      and(
        inArray(routeImages.routeId, routeIds),
        eq(routes.createdById, userId),
      ),
    )
    .orderBy(
      asc(routeImages.routeId),
      asc(routeImages.sortOrder),
      asc(routeImages.id),
    );
}

/** 指定ユーザーが所有するルートの画像を表示順で返す。 */
export function findOwnedRouteImages(
  database: Pick<typeof db, "select">,
  userId: string,
  routeId: number,
) {
  return database
    .select({
      id: routeImages.id,
      storagePath: routeImages.storagePath,
      sortOrder: routeImages.sortOrder,
    })
    .from(routeImages)
    .innerJoin(routes, eq(routeImages.routeId, routes.id))
    .where(
      and(eq(routeImages.routeId, routeId), eq(routes.createdById, userId)),
    )
    .orderBy(asc(routeImages.sortOrder), asc(routeImages.id));
}

/** 所有ルートの行ロックを保持したトランザクションで画像を登録する。 */
export async function insertRouteImage(
  tx: Pick<typeof db, "insert">,
  image: Pick<
    typeof routeImages.$inferInsert,
    "routeId" | "storagePath" | "sortOrder"
  >,
) {
  const [created] = await tx
    .insert(routeImages)
    .values(image)
    .returning({ id: routeImages.id });
  return created;
}

/** 所有ルートの指定画像に配列順の表示順を付け、更新できた画像IDを返す。 */
export function updateOwnedRouteImageOrder(
  tx: Pick<typeof db, "select" | "update">,
  userId: string,
  routeId: number,
  imageIds: number[],
) {
  const ownedRoutes = tx
    .select({ id: routes.id })
    .from(routes)
    .where(and(eq(routes.id, routeId), eq(routes.createdById, userId)));
  const positions = sql.join(
    imageIds.map((id, index) => sql`when ${id} then ${index}::integer`),
    sql` `,
  );
  return tx
    .update(routeImages)
    .set({
      sortOrder: sql`case ${routeImages.id} ${positions} else ${routeImages.sortOrder} end`,
    })
    .where(
      and(
        inArray(routeImages.routeId, ownedRoutes),
        inArray(routeImages.id, imageIds),
      ),
    )
    .returning({ id: routeImages.id });
}

/** 所有ルートに紐づく画像だけを削除し、対象なしの場合はundefinedを返す。 */
export async function deleteOwnedRouteImage(
  database: Pick<typeof db, "select" | "delete">,
  userId: string,
  imageId: number,
) {
  const ownedRoutes = database
    .select({ id: routes.id })
    .from(routes)
    .where(eq(routes.createdById, userId));
  const [deleted] = await database
    .delete(routeImages)
    .where(
      and(
        eq(routeImages.id, imageId),
        inArray(routeImages.routeId, ownedRoutes),
      ),
    )
    .returning({ storagePath: routeImages.storagePath });
  return deleted;
}
