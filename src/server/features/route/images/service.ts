import "server-only";

import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { db } from "~/server/db";
import { getPlanLimits } from "~/server/quota/config";
import type { RouteImageContentType } from "~/shared/schemas/routeImage";
import { canViewRoute } from "../domain";
import {
  deleteOwnedRouteImage,
  findOwnedRouteImages,
  insertRouteImage,
  updateOwnedRouteImageOrder,
} from "./repository";
import {
  removeRouteImageFile,
  removeRouteImageFolder,
  routeImageExists,
  signRouteImageUpload,
  signRouteImageUrls,
} from "./client";
import { findOwnedRouteForUpdate } from "../repository";

const imageFilenameSchema = z.uuidv4();

function requireImageCapacity(imageCount: number) {
  if (imageCount >= getPlanLimits().maxImagesPerRoute) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS" });
  }
}

function routeImageFolder(userId: string, routeId: number) {
  return `routes/${userId}/${routeId}`;
}

/** 所有ルートに空き枠がある場合だけ、個別パスのアップロードトークンを発行する。 */
export async function createRouteImageUpload(
  database: typeof db,
  userId: string,
  routeId: number,
  contentType: RouteImageContentType,
) {
  await database.transaction(async (tx) => {
    const route = await findOwnedRouteForUpdate(tx, userId, routeId);
    if (!route) throw new TRPCError({ code: "NOT_FOUND" });
    const images = await findOwnedRouteImages(tx, userId, routeId);
    requireImageCapacity(images.length);
  });
  const extension = contentType === "image/jpeg" ? "jpg" : "webp";
  return signRouteImageUpload(
    `${routeImageFolder(userId, routeId)}/${randomUUID()}.${extension}`,
  );
}

/**
 * 実在する画像を登録する。同じパスの再確定は既存の画像IDを返す。
 * 確定に失敗した場合は、所有ルートの未登録ファイルの削除を試みる。
 */
export async function confirmRouteImage(
  database: typeof db,
  userId: string,
  routeId: number,
  path: string,
) {
  const prefix = `${routeImageFolder(userId, routeId)}/`;
  const filename = /^([^.]+)\.(?:webp|jpg)$/.exec(path.slice(prefix.length));
  if (
    !path.startsWith(prefix) ||
    !imageFilenameSchema.safeParse(filename?.[1]).success
  ) {
    throw new TRPCError({ code: "BAD_REQUEST" });
  }
  try {
    return await database.transaction(async (tx) => {
      const route = await findOwnedRouteForUpdate(tx, userId, routeId);
      if (!route) throw new TRPCError({ code: "NOT_FOUND" });
      const images = await findOwnedRouteImages(tx, userId, routeId);
      const existing = images.find((image) => image.storagePath === path);
      if (existing) return { id: existing.id };
      requireImageCapacity(images.length);
      if (!(await routeImageExists(path))) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      const image = await insertRouteImage(tx, {
        routeId,
        storagePath: path,
        sortOrder: (images.at(-1)?.sortOrder ?? -1) + 1,
      });
      if (!image) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      return image;
    });
  } catch (error) {
    await removeUnconfirmedRouteImage(database, userId, routeId, path);
    throw error;
  }
}

async function removeUnconfirmedRouteImage(
  database: typeof db,
  userId: string,
  routeId: number,
  path: string,
) {
  try {
    // 確定処理の終了後に再ロックし、再送で確定した画像を削除しない。
    await database.transaction(async (tx) => {
      const route = await findOwnedRouteForUpdate(tx, userId, routeId);
      if (!route) return;
      const images = await findOwnedRouteImages(tx, userId, routeId);
      if (images.some((image) => image.storagePath === path)) return;
      await removeRouteImageFile(path);
    });
  } catch {
    console.error("unconfirmed route image cleanup failed");
  }
}

/** 所有する画像のDB行を削除したあとにStorageの削除を試行する。 */
export async function deleteRouteImage(
  database: typeof db,
  userId: string,
  imageId: number,
) {
  const deleted = await deleteOwnedRouteImage(database, userId, imageId);
  if (!deleted) throw new TRPCError({ code: "NOT_FOUND" });
  await removeRouteImageFile(deleted.storagePath);
}

/** 所有ルートの画像順をまとめて保存する。画像の追加・削除で一覧が変わっていた場合は競合を返す。 */
export async function reorderRouteImages(
  database: typeof db,
  userId: string,
  routeId: number,
  imageIds: number[],
) {
  await database.transaction(async (tx) => {
    const route = await findOwnedRouteForUpdate(tx, userId, routeId);
    if (!route) throw new TRPCError({ code: "NOT_FOUND" });
    const images = await findOwnedRouteImages(tx, userId, routeId);
    const imageIdSet = new Set(imageIds);
    if (
      imageIds.length !== images.length ||
      images.some(({ id }) => !imageIdSet.has(id))
    ) {
      throw new TRPCError({ code: "CONFLICT" });
    }

    const updated = await updateOwnedRouteImageOrder(
      tx,
      userId,
      routeId,
      imageIds,
    );
    // 検証後に画像が削除されていた場合も、残りの画像だけを更新せずにロールバックする。
    if (updated.length !== images.length) {
      throw new TRPCError({ code: "CONFLICT" });
    }
  });
}

/** 閲覧が許可されたルートの画像だけに署名URLを付ける。URLを発行できない画像はurlがnullになる。 */
export async function getRouteImages(
  database: typeof db,
  route: { id: number; createdById: string },
  userId: string,
) {
  if (!canViewRoute(route, userId)) return [];
  const images = await findOwnedRouteImages(database, userId, route.id);
  if (images.length === 0) return [];
  let urls: Map<string, string> | undefined;
  try {
    urls = await signRouteImageUrls(images.map((image) => image.storagePath));
  } catch {
    console.error("route images signing failed");
  }
  return images.map(({ id, sortOrder, storagePath }) => ({
    id,
    sortOrder,
    url: urls?.get(storagePath) ?? null,
  }));
}

/** DBから削除済みのルートに紐づく画像をStorageから削除する。 */
export function removeDeletedRouteImages(userId: string, routeId: number) {
  return removeRouteImageFolder(routeImageFolder(userId, routeId));
}
