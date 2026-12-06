import "server-only";

import { StorageClient } from "@supabase/storage-js";
import { TRPCError } from "@trpc/server";
import { env } from "~/env";

const BUCKET = "route-images";
const SIGNED_URL_EXPIRY_SECONDS = 60 * 60;
const STORAGE_PAGE_SIZE = 100;

function getStorage() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  }
  const storageUrl = new URL("/storage/v1", SUPABASE_URL).href;
  const bucket = new StorageClient(storageUrl, {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  }).from(BUCKET);
  return { bucket, storageUrl };
}

/** 指定パスに新規アップロードするためのトークンを発行する。 */
export async function signRouteImageUpload(path: string) {
  const { bucket, storageUrl } = getStorage();
  const { data, error } = await bucket.createSignedUploadUrl(path, {
    upsert: false,
  });
  if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  return { path: data.path, token: data.token, storageUrl };
}

/** 指定パスのオブジェクトの存在を確認する。Storageへの接続失敗時はエラーを返す。 */
export async function routeImageExists(path: string) {
  try {
    const { data } = await getStorage().bucket.exists(path);
    return data;
  } catch {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  }
}

/** 画像パスごとに1時間有効な閲覧URLを発行する。 */
export async function signRouteImageUrls(paths: string[]) {
  const { data, error } = await getStorage().bucket.createSignedUrls(
    paths,
    SIGNED_URL_EXPIRY_SECONDS,
  );
  if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
  const urls = new Map<string, string>();
  for (const image of data) {
    if (image.path && image.signedUrl) urls.set(image.path, image.signedUrl);
  }
  return urls;
}

/** DBから削除済みの画像をStorageから削除する。失敗はログに記録する。 */
export async function removeRouteImageFile(path: string) {
  try {
    const { error } = await getStorage().bucket.remove([path]);
    if (error) throw error;
  } catch {
    console.error("route image storage removal failed");
  }
}

/** 削除済みルートの画像を、未確定のアップロードも含めて削除する。失敗はログに記録する。 */
export async function removeRouteImageFolder(folder: string) {
  try {
    const { bucket } = getStorage();
    const paths: string[] = [];
    for (let offset = 0; ; offset += STORAGE_PAGE_SIZE) {
      const { data, error } = await bucket.list(folder, {
        limit: STORAGE_PAGE_SIZE,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw error;
      for (const file of data) {
        if (file.id) paths.push(`${folder}/${file.name}`);
      }
      if (data.length < STORAGE_PAGE_SIZE) break;
    }
    for (let start = 0; start < paths.length; start += STORAGE_PAGE_SIZE) {
      const { error } = await bucket.remove(
        paths.slice(start, start + STORAGE_PAGE_SIZE),
      );
      if (error) console.error("route image storage batch removal failed");
    }
  } catch {
    console.error("route image storage folder removal failed");
  }
}
