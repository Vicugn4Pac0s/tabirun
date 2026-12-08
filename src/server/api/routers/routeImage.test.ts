import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "~/server/db";
import { routeImageRouter } from "./routeImage";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  lock: vi.fn(),
  transaction: vi.fn(),
  findOwnedRouteImages: vi.fn(),
  insertRouteImage: vi.fn(),
  deleteOwnedRouteImage: vi.fn(),
  updateOwnedRouteImageOrder: vi.fn(),
  signRouteImageUpload: vi.fn(),
  routeImageExists: vi.fn(),
  removeRouteImageFile: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({ env: { NODE_ENV: "test" } }));
vi.mock("~/server/auth", () => ({ auth: vi.fn() }));
vi.mock("~/server/db", () => ({
  db: { transaction: mocks.transaction, select: mocks.select },
}));
vi.mock("~/server/features/route/images/repository", () => ({
  findOwnedRouteImages: mocks.findOwnedRouteImages,
  insertRouteImage: mocks.insertRouteImage,
  deleteOwnedRouteImage: mocks.deleteOwnedRouteImage,
  updateOwnedRouteImageOrder: mocks.updateOwnedRouteImageOrder,
}));
vi.mock("~/server/features/route/images/client", () => ({
  signRouteImageUpload: mocks.signRouteImageUpload,
  routeImageExists: mocks.routeImageExists,
  removeRouteImageFile: mocks.removeRouteImageFile,
}));

const routeId = 1;
const filename = "d9428888-122b-4be1-8b03-5a48280bd231.webp";
const path = `routes/owner/${routeId}/${filename}`;
const imagesToReorder = [
  { id: 7, storagePath: path, sortOrder: 0 },
  { id: 8, storagePath: "second.webp", sortOrder: 4 },
];

function caller(userId: string | null = "owner") {
  return routeImageRouter.createCaller({
    db,
    headers: new Headers(),
    session: userId
      ? { user: { id: userId, isAdmin: false }, expires: "2099-01-01" }
      : null,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.transaction.mockImplementation(
    (callback: (tx: typeof db) => Promise<unknown>) => callback(db),
  );
  mocks.select.mockReturnValue({ from: mocks.from });
  mocks.from.mockReturnValue({ where: mocks.where });
  mocks.where.mockReturnValue({ for: mocks.lock });
  mocks.lock.mockResolvedValue([{ id: routeId, createdById: "owner" }]);
  mocks.findOwnedRouteImages.mockResolvedValue([]);
});

describe("routeImage", () => {
  it("未ログインの利用者にはアップロードURLを発行しない", async () => {
    await expect(
      caller(null).createUploadUrl({ routeId }),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it.each([
    { input: { routeId }, extension: "webp" },
    {
      input: { routeId, contentType: "image/webp" as const },
      extension: "webp",
    },
    {
      input: { routeId, contentType: "image/jpeg" as const },
      extension: "jpg",
    },
  ])(
    "所有ルートに.$extensionのアップロードパスを発行する ($input.contentType)",
    async ({ input, extension }) => {
      mocks.signRouteImageUpload.mockImplementation((path: string) => ({
        path,
        token: "upload-token",
        storageUrl: "https://storage.example.test/storage/v1",
      }));

      const upload = await caller().createUploadUrl(input);
      expect(upload.path).toMatch(
        /^routes\/owner\/1\/[0-9a-f-]{36}\.(webp|jpg)$/,
      );
      expect(upload.path.endsWith(`.${extension}`)).toBe(true);
      expect(upload.token).toBe("upload-token");
      expect(mocks.lock).toHaveBeenCalledWith("update");
    },
  );

  it("他人のルートではアップロードも確定も拒否する", async () => {
    mocks.lock.mockResolvedValue([]);
    await expect(
      caller("other").createUploadUrl({ routeId }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      caller("other").confirm({ routeId, path: `routes/other/1/${filename}` }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.signRouteImageUpload).not.toHaveBeenCalled();
    expect(mocks.routeImageExists).not.toHaveBeenCalled();
    expect(mocks.removeRouteImageFile).not.toHaveBeenCalled();
  });

  it("対応外のMIME型のアップロード署名を発行しない", async () => {
    const input = { routeId, contentType: "image/png" };
    // @ts-expect-error 外部から不正なMIME型が渡された場合を確認する。
    await expect(caller().createUploadUrl(input)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.signRouteImageUpload).not.toHaveBeenCalled();
  });

  it.each([
    `routes/other/1/${filename}`,
    `routes/owner/10/${filename}`,
    `routes/owner/1/../1/${filename}`,
    "routes/owner/1/not-a-uuid.webp",
    `routes/owner/1/${filename.replace(".webp", ".png")}`,
    `routes/owner/1/${filename.replace(".webp", ".jpg")}/extra`,
  ])("ルート画像として無効なパスを拒否する (%s)", async (path) => {
    await expect(caller().confirm({ routeId, path })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.removeRouteImageFile).not.toHaveBeenCalled();
  });

  it("10枚ある場合は署名発行と確定を拒否し、確定時だけStorageから削除する", async () => {
    mocks.findOwnedRouteImages.mockResolvedValue(
      Array.from({ length: 10 }, (_, id) => ({
        id,
        sortOrder: id,
        storagePath: `existing-${id}`,
      })),
    );
    await expect(caller().createUploadUrl({ routeId })).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    expect(mocks.removeRouteImageFile).not.toHaveBeenCalled();
    await expect(caller().confirm({ routeId, path })).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    expect(mocks.signRouteImageUpload).not.toHaveBeenCalled();
    expect(mocks.insertRouteImage).not.toHaveBeenCalled();
    expect(mocks.removeRouteImageFile).toHaveBeenCalledExactlyOnceWith(path);
  });

  it("画像の登録失敗後にStorageから削除し、確定のエラーを返す", async () => {
    mocks.routeImageExists.mockResolvedValue(true);
    mocks.insertRouteImage.mockRejectedValue(new Error("DB unavailable"));

    await expect(caller().confirm({ routeId, path })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "DB unavailable",
    });
    expect(mocks.insertRouteImage).toHaveBeenCalledBefore(
      mocks.removeRouteImageFile,
    );
    expect(mocks.removeRouteImageFile).toHaveBeenCalledExactlyOnceWith(path);
  });

  it("再確認で同じパスが登録済みならStorageから削除しない", async () => {
    mocks.findOwnedRouteImages
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 7, storagePath: path, sortOrder: 0 }]);
    mocks.routeImageExists.mockResolvedValue(true);
    mocks.insertRouteImage.mockRejectedValue(new Error("DB unavailable"));

    await expect(caller().confirm({ routeId, path })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(mocks.lock).toHaveBeenCalledTimes(2);
    expect(mocks.removeRouteImageFile).not.toHaveBeenCalled();
  });

  it("Storage削除が失敗してもログを出し、確定のエラーを維持する", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.routeImageExists.mockResolvedValue(false);
    mocks.removeRouteImageFile.mockRejectedValue(
      new Error("Storage unavailable"),
    );

    try {
      await expect(caller().confirm({ routeId, path })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(log).toHaveBeenCalledExactlyOnceWith(
        "unconfirmed route image cleanup failed",
      );
    } finally {
      log.mockRestore();
    }
  });

  it.each([path, path.replace(".webp", ".jpg")])(
    "実在する10枚目の画像をルートの行ロック下で登録する (%s)",
    async (path) => {
      mocks.findOwnedRouteImages.mockResolvedValue(
        Array.from({ length: 9 }, (_, id) => ({
          id,
          sortOrder: id,
          storagePath: `existing-${id}`,
        })),
      );
      mocks.routeImageExists.mockResolvedValue(true);
      mocks.insertRouteImage.mockResolvedValue({ id: 10 });
      await expect(caller().confirm({ routeId, path })).resolves.toEqual({
        id: 10,
      });
      expect(mocks.lock).toHaveBeenCalledWith("update");
      expect(mocks.routeImageExists).toHaveBeenCalledWith(path);
      expect(mocks.insertRouteImage).toHaveBeenCalledWith(db, {
        routeId,
        storagePath: path,
        sortOrder: 9,
      });
    },
  );

  it("未アップロードのパスは登録しない", async () => {
    mocks.routeImageExists.mockResolvedValue(false);
    await expect(caller().confirm({ routeId, path })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(mocks.insertRouteImage).not.toHaveBeenCalled();
    expect(mocks.removeRouteImageFile).toHaveBeenCalledExactlyOnceWith(path);
  });

  it("同じパスを再確定しても画像を追加しない", async () => {
    mocks.findOwnedRouteImages.mockResolvedValue([
      { id: 7, storagePath: path, sortOrder: 0 },
    ]);
    await expect(caller().confirm({ routeId, path })).resolves.toEqual({
      id: 7,
    });
    expect(mocks.insertRouteImage).not.toHaveBeenCalled();
    expect(mocks.removeRouteImageFile).not.toHaveBeenCalled();
  });

  it("他人の画像を削除できない", async () => {
    mocks.deleteOwnedRouteImage.mockResolvedValue(undefined);
    await expect(caller("other").delete({ imageId: 7 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(mocks.deleteOwnedRouteImage).toHaveBeenCalledWith(db, "other", 7);
    expect(mocks.removeRouteImageFile).not.toHaveBeenCalled();
  });

  it("画像のDB削除が成功したあとでStorageから削除する", async () => {
    mocks.deleteOwnedRouteImage.mockResolvedValue({ storagePath: path });
    await expect(caller().delete({ imageId: 7 })).resolves.toBeUndefined();
    expect(mocks.deleteOwnedRouteImage).toHaveBeenCalledBefore(
      mocks.removeRouteImageFile,
    );
    expect(mocks.removeRouteImageFile).toHaveBeenCalledWith(path);
  });

  it("所有ルートをロックして、先頭を含む画像順をまとめて保存する", async () => {
    mocks.findOwnedRouteImages.mockResolvedValue(imagesToReorder);
    mocks.updateOwnedRouteImageOrder.mockResolvedValue([{ id: 7 }, { id: 8 }]);

    await expect(
      caller().reorder({ routeId, imageIds: [8, 7] }),
    ).resolves.toBeUndefined();
    expect(mocks.lock).toHaveBeenCalledWith("update");
    expect(mocks.lock).toHaveBeenCalledBefore(mocks.updateOwnedRouteImageOrder);
    expect(mocks.updateOwnedRouteImageOrder).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      routeId,
      [8, 7],
    );
  });

  it("他人のルートの画像順を保存できない", async () => {
    mocks.lock.mockResolvedValue([]);

    await expect(
      caller("other").reorder({ routeId, imageIds: [8, 7] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mocks.findOwnedRouteImages).not.toHaveBeenCalled();
    expect(mocks.updateOwnedRouteImageOrder).not.toHaveBeenCalled();
  });

  it("重複した画像IDを拒否する", async () => {
    await expect(
      caller().reorder({ routeId, imageIds: [8, 8] }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("要求の画像が現在の一覧と一致しなければ並び順を変更しない", async () => {
    mocks.findOwnedRouteImages.mockResolvedValue(imagesToReorder);

    await expect(
      caller().reorder({ routeId, imageIds: [8, 9] }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.updateOwnedRouteImageOrder).not.toHaveBeenCalled();
  });

  it("検証後に画像が削除されていた場合は更新の途中で競合を返す", async () => {
    mocks.findOwnedRouteImages.mockResolvedValue(imagesToReorder);
    mocks.updateOwnedRouteImageOrder.mockResolvedValue([{ id: 7 }]);

    await expect(
      caller().reorder({ routeId, imageIds: [8, 7] }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
