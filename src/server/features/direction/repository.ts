import "server-only";

import { and, eq, gt, lte } from "drizzle-orm";
import type { db } from "~/server/db";
import { directionPreviewCache } from "~/server/db/schema";
import type { DirectionInput } from "~/shared/schemas";
import {
  DIRECTION_PREVIEW_CACHE_TTL_MS,
  getReusableRouteDirection,
  getRoutePointsHash,
  toSavedGoogleRouteDirection,
  type GoogleRouteDirection,
  type SavedRouteDirection,
} from "~/server/features/direction/domain";

type RoutePoints = DirectionInput["routePoints"];
type PreviewCacheWriteDb = Pick<typeof db, "delete" | "insert">;
type PreviewCacheReadDb = Pick<typeof db, "select">;

async function deleteExpiredDirectionPreviews(
  database: PreviewCacheWriteDb,
  now: Date,
) {
  await database
    .delete(directionPreviewCache)
    .where(lte(directionPreviewCache.expiresAt, now));
}

/**
 * 計算と利用回数の計上が成功したプレビューを、ユーザーと地点ハッシュで保存する。
 * 同じキーの再プレビューは計算日時を更新し、期限をその時刻から延ばす。
 * 経路として保存できない応答は書かない。書き込み失敗はログに残し、例外にしない。
 */
export async function saveDirectionPreview(
  database: PreviewCacheWriteDb,
  userId: string,
  input: DirectionInput,
  direction: GoogleRouteDirection,
): Promise<void> {
  try {
    const now = new Date();
    const points = input.routePoints;
    const pointsHash = getRoutePointsHash(points);
    const saved = toSavedGoogleRouteDirection(
      direction,
      points,
      pointsHash,
      now,
    );
    if (saved?.directionSource !== "routes_api") return;
    const expiresAt = new Date(now.getTime() + DIRECTION_PREVIEW_CACHE_TTL_MS);
    const cached = {
      encodedPolyline: saved.encodedPolyline,
      distanceMeters: saved.distanceMeters,
      duration: saved.duration,
      directionSource: saved.directionSource,
      directionCalculatedAt: saved.directionCalculatedAt,
      expiresAt,
    };
    await deleteExpiredDirectionPreviews(database, now);
    await database
      .insert(directionPreviewCache)
      .values({ userId, pointsHash, ...cached })
      .onConflictDoUpdate({
        target: [
          directionPreviewCache.userId,
          directionPreviewCache.pointsHash,
        ],
        set: cached,
      });
  } catch (error) {
    // 地点やpolylineはログに残さない。失敗時は保存側が再計算する。
    console.error(
      "direction preview cache write failed",
      error instanceof Error ? error.name : "unknown",
    );
  }
}

/**
 * 同一ユーザーの未期限切れプレビューを返す。無ければnull。
 * 期限は expires_at が現在時刻より後かで判定する。他ユーザーの行は返さない。
 */
export async function findReusableDirectionPreview(
  database: PreviewCacheReadDb,
  userId: string,
  points: RoutePoints,
  now: Date,
): Promise<SavedRouteDirection | null> {
  const pointsHash = getRoutePointsHash(points);
  const [row] = await database
    .select()
    .from(directionPreviewCache)
    .where(
      and(
        eq(directionPreviewCache.userId, userId),
        eq(directionPreviewCache.pointsHash, pointsHash),
        gt(directionPreviewCache.expiresAt, now),
      ),
    )
    .limit(1);
  if (!row) return null;
  if (
    row.userId !== userId ||
    row.pointsHash !== pointsHash ||
    !(row.expiresAt.getTime() > now.getTime())
  ) {
    return null;
  }
  return getReusableRouteDirection(
    {
      directionSource: "routes_api",
      encodedPolyline: row.encodedPolyline,
      distanceMeters: row.distanceMeters,
      duration: row.duration,
      directionCalculatedAt: row.directionCalculatedAt,
      directionPointsHash: row.pointsHash,
    },
    points,
    now,
  );
}
