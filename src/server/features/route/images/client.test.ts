import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  removeRouteImageFile,
  removeRouteImageFolder,
  routeImageExists,
  signRouteImageUrls,
} from "./client";

const bucket = vi.hoisted(() => ({
  createSignedUrls: vi.fn(),
  exists: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({
  env: {
    SUPABASE_URL: "https://storage.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "test-role-key",
  },
}));
vi.mock("@supabase/storage-js", () => ({
  StorageClient: class {
    from() {
      return bucket;
    }
  },
}));

const folder = "routes/owner/1";
const path = `${folder}/image.webp`;

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.restoreAllMocks());

describe("ルート画像のStorage操作", () => {
  it("画像の署名URLを1時間の有効期限で一括発行する", async () => {
    const signedUrl = "https://storage.example.test/signed-image";
    bucket.createSignedUrls.mockResolvedValue({
      data: [{ path, signedUrl }],
      error: null,
    });
    await expect(signRouteImageUrls([path])).resolves.toEqual(
      new Map([[path, signedUrl]]),
    );
    expect(bucket.createSignedUrls).toHaveBeenCalledWith([path], 3600);
  });

  it("Storageのオブジェクト未検出をfalseとして扱う", async () => {
    bucket.exists.mockResolvedValue({
      data: false,
      error: new Error("not found"),
    });
    await expect(routeImageExists(path)).resolves.toBe(false);
  });

  it("未確定のアップロードも含めてルート配下のファイルを削除する", async () => {
    bucket.list.mockResolvedValue({
      data: [
        { id: "file", name: "image.webp" },
        { id: "pending", name: "pending.webp" },
      ],
      error: null,
    });
    bucket.remove.mockResolvedValue({ error: null });
    await removeRouteImageFolder(folder);
    expect(bucket.list).toHaveBeenCalledWith(
      folder,
      expect.objectContaining({ offset: 0 }),
    );
    expect(bucket.remove).toHaveBeenCalledWith([
      path,
      `${folder}/pending.webp`,
    ]);
  });

  it("削除失敗をログに残し、呼び出し元には例外を返さない", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    bucket.remove.mockResolvedValue({ error: new Error("remove failed") });
    await expect(removeRouteImageFile(path)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledOnce();
  });
});
