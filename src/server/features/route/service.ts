import "server-only";

import { TRPCError } from "@trpc/server";
import type { db } from "~/server/db";
import type {
  RouteCreateDraftInput,
  RouteUpdatePointsInput,
  RouteUpdateDetailsInput,
} from "~/shared/schemas";
import {
  CLEARED_DIRECTION,
  findUserRoutes,
  findUserDrafts,
  findOwnedRouteForUpdate,
  insertOwnedRoute,
  updateOwnedRoute,
  deleteOwnedRoute,
  saveOwnedRouteDirection,
  toRoute,
} from "~/server/features/route/repository";
import {
  getRoutePointsHash,
  getReusableRouteDirection,
  createStraightLineDirection,
  toSavedGoogleRouteDirection,
  type SavedRouteDirection,
} from "~/server/features/direction/domain";
import { findReusableDirectionPreview } from "~/server/features/direction/repository";
import { tryGetDirection } from "~/server/features/direction/service";
import { getPlanLimits } from "~/server/quota/config";
import { hasQuotaRemaining } from "~/server/quota/service";
import { getRouteImages, removeDeletedRouteImages } from "./images/service";
import { signRouteImageUrls } from "./images/client";
import { findFirstRouteImages } from "./images/repository";
import type { routes } from "~/server/db/schema";
import { classifyRouteDistance } from "./domain";

type RouteDirectionDb = Pick<
  typeof db,
  "query" | "insert" | "update" | "select" | "delete" | "transaction"
>;
type RouteForDirection = Omit<
  typeof routes.$inferSelect,
  "points" | "distanceCategory"
> & {
  points: RouteCreateDraftInput["points"];
};

/**
 * 指定ユーザーの完了済みルート一覧を返す。サムネイルの署名に失敗した場合も一覧は返す。
 */
export async function getUserRoutes(database: typeof db, userId: string) {
  const routes = await findUserRoutes(database, userId);
  if (routes.length === 0) return [];

  const firstImages = await findFirstRouteImages(
    database,
    userId,
    routes.map(({ id }) => id),
  );
  const thumbnailUrls = new Map<number, string>();
  if (firstImages.length > 0) {
    try {
      const urls = await signRouteImageUrls(
        firstImages.map(({ storagePath }) => storagePath),
      );
      for (const { routeId, storagePath } of firstImages) {
        const url = urls.get(storagePath);
        if (url) thumbnailUrls.set(routeId, url);
      }
    } catch {
      console.error("route thumbnails signing failed");
    }
  }

  return routes.map((route) => ({
    ...route,
    thumbnailUrl: thumbnailUrls.get(route.id) ?? null,
  }));
}

/** 指定ユーザーの下書き一覧を返す。未登録なら空配列を返す。 */
export function getUserDrafts(database: typeof db, userId: string) {
  return findUserDrafts(database, userId);
}

/**
 * 所有ルートの詳細と経路を返し、対象がなければNOT_FOUNDを投げる。
 * 同じトランザクションの行ロックを保持したまま経路を計算・保存する場合がある。
 */
export async function getRouteDetail(
  database: typeof db,
  userId: string,
  id: number,
) {
  const detail = await database.transaction(async (tx) => {
    const row = await findOwnedRouteForUpdate(tx, userId, id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND" });
    const route = toRoute(row);
    const directionResult = await ensureRouteDirection(tx, userId, route);
    return {
      id: route.id,
      title: route.title,
      status: route.status,
      points: route.points,
      createdById: route.createdById,
      createdAt: route.createdAt,
      updatedAt: route.updatedAt,
      ...directionResult,
    };
  });
  const images = await getRouteImages(database, detail, userId);
  return {
    ...detail,
    images,
    maxImagesPerRoute: getPlanLimits().maxImagesPerRoute,
  };
}

/** 地点を下書きとして登録し、経路を計算・保存してIDを返す。経路取得失敗でも地点は保存する。 */
export async function createRouteDraft(
  database: typeof db,
  userId: string,
  input: RouteCreateDraftInput,
) {
  return database.transaction(async (tx) => {
    const date = new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const [created] = await insertOwnedRoute(tx, userId, {
      title: `${date}のルート`,
      points: input.points,
      status: "draft",
    });
    if (!created) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    await ensureRouteDirection(tx, userId, toRoute(created), {
      updateDistanceCategory: true,
    });
    return { id: created.id };
  });
}

/** 所有ルートの地点だけを更新する。変更時は経路を再計算し、失敗しても地点は保存する。 */
export async function updateRoutePoints(
  database: typeof db,
  userId: string,
  input: RouteUpdatePointsInput,
): Promise<void> {
  await database.transaction(async (tx) => {
    const row = await findOwnedRouteForUpdate(tx, userId, input.id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND" });
    const existing = toRoute(row);
    if (
      getRoutePointsHash(existing.points) === getRoutePointsHash(input.points)
    )
      return;
    const changes = {
      points: JSON.stringify(input.points),
      updatedAt: new Date(),
      ...CLEARED_DIRECTION,
      distanceCategory: null,
    };
    const updated = await updateOwnedRoute(tx, userId, input.id, changes);
    if (updated.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
    await ensureRouteDirection(
      tx,
      userId,
      { ...existing, ...changes, points: input.points },
      { updateDistanceCategory: true },
    );
  });
}

/** 所有ルートの名前だけを保存する。地点・作成状況・経路は変更せず、対象なしはNOT_FOUND。 */
export async function updateRouteDetails(
  database: typeof db,
  userId: string,
  input: RouteUpdateDetailsInput,
): Promise<void> {
  const updated = await updateOwnedRoute(database, userId, input.id, {
    title: input.title,
    updatedAt: new Date(),
  });
  if (updated.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
}

/** 所有ルートを完了にする。完了済みなら更新せず、対象なしはNOT_FOUND。 */
export async function completeRoute(
  database: typeof db,
  userId: string,
  id: number,
): Promise<void> {
  await database.transaction(async (tx) => {
    const row = await findOwnedRouteForUpdate(tx, userId, id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND" });
    if (row.status === "completed") return;
    const updated = await updateOwnedRoute(tx, userId, id, {
      status: "completed",
      updatedAt: new Date(),
    });
    if (updated.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
  });
}

/**
 * 所有ルートを削除し、対象がなければNOT_FOUNDを投げる。
 * 他人のルートも対象なしと同じ扱いにする。
 */
export async function deleteRoute(
  database: typeof db,
  userId: string,
  id: number,
): Promise<void> {
  const deleted = await deleteOwnedRoute(database, userId, id);
  if (deleted.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
  await removeDeletedRouteImages(userId, id);
}

/**
 * 保存済み経路、同一ユーザーの未期限切れプレビュー、新規計算の順で経路を保存する。
 * プレビュー参照の失敗はキャッシュミスとして計算へ進む。取得時の計算日時を引き継ぎ、残数確認より先に使う。
 * 呼出側でロックした同じトランザクションを使う。所有者不一致・保存0件はNOT_FOUND。
 */
export async function ensureRouteDirection(
  tx: RouteDirectionDb,
  userId: string,
  route: RouteForDirection,
  { updateDistanceCategory = false } = {},
): Promise<
  | { direction: SavedRouteDirection; directionErrorCode: null }
  | { direction: null; directionErrorCode: "INTERNAL_SERVER_ERROR" }
> {
  if (route.createdById !== userId) throw new TRPCError({ code: "NOT_FOUND" });
  const points = route.points;
  const now = new Date();
  const reusable = getReusableRouteDirection(route, points, now);
  if (reusable) return { direction: reusable, directionErrorCode: null };

  async function saveDirection(result: SavedRouteDirection) {
    const distanceCategory =
      result.directionSource === "routes_api" && result.distanceMeters !== null
        ? classifyRouteDistance(result.distanceMeters)
        : null;
    const updated = await saveOwnedRouteDirection(
      tx,
      userId,
      route.id,
      result,
      updateDistanceCategory ? distanceCategory : undefined,
    );
    if (updated.length === 0) throw new TRPCError({ code: "NOT_FOUND" });
  }

  // 同一トランザクションのSQL失敗はPostgresがtxを中断する。SAVEPOINT内に閉じ、失敗はキャッシュミスにする。
  let preview: SavedRouteDirection | null = null;
  try {
    preview = await tx.transaction((inner) =>
      findReusableDirectionPreview(inner, userId, points, now),
    );
  } catch (error) {
    console.error(
      "direction preview cache read failed",
      error instanceof Error ? error.name : "unknown",
    );
  }
  if (preview) {
    await saveDirection(preview);
    return { direction: preview, directionErrorCode: null };
  }

  const quotaCheckedAt = new Date();
  const quotaRemaining = await hasQuotaRemaining(tx, userId, "direction");

  const pointsHash = getRoutePointsHash(points);
  let result: SavedRouteDirection;
  if (!quotaRemaining) {
    result = createStraightLineDirection(points, pointsHash, quotaCheckedAt);
  } else {
    const direction = await tryGetDirection(tx, userId, {
      routePoints: points,
    });
    if (!direction) {
      return { direction: null, directionErrorCode: "INTERNAL_SERVER_ERROR" };
    }
    const validated = toSavedGoogleRouteDirection(
      direction,
      points,
      pointsHash,
      new Date(),
    );
    if (!validated) {
      return { direction: null, directionErrorCode: "INTERNAL_SERVER_ERROR" };
    }
    result = validated;
  }

  await saveDirection(result);

  return { direction: result, directionErrorCode: null };
}
