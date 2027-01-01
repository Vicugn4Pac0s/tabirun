import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { encode } from "@googlemaps/polyline-codec";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { db } from "~/server/db";
import type * as ImageRepository from "~/server/features/route/images/repository";
import { directionPreviewCache, routes } from "~/server/db/schema";
import {
  getRoutePointsHash,
  ROUTE_DIRECTION_CACHE_MAX_AGE_MS,
  type RouteDirectionSnapshot,
} from "~/server/features/direction/domain";
import { routeRouter } from "./route";

const {
  findFirst,
  select,
  selectFrom,
  selectWhere,
  lock,
  update,
  updateSet,
  updateWhere,
  remove,
  removeWhere,
  transaction,
  insert,
  insertValues,
  insertReturning,
  previewLimit,
  hasQuotaRemaining,
  incrementQuota,
  computeRoute,
  findOwnedRouteImages,
  findFirstRouteImagesMock,
  signRouteImageUrls,
  removeRouteImageFolder,
} = vi.hoisted(() => ({
  findFirst: vi.fn(),
  select: vi.fn(),
  selectFrom: vi.fn(),
  selectWhere: vi.fn(),
  lock: vi.fn(),
  update: vi.fn(),
  updateSet: vi.fn(),
  updateWhere: vi.fn(),
  remove: vi.fn(),
  removeWhere: vi.fn(),
  transaction: vi.fn(),
  insert: vi.fn(),
  insertValues: vi.fn(),
  insertReturning: vi.fn(),
  previewLimit: vi.fn(),
  hasQuotaRemaining: vi.fn(),
  incrementQuota: vi.fn(),
  computeRoute: vi.fn(),
  findOwnedRouteImages: vi.fn(),
  findFirstRouteImagesMock: vi.fn(),
  signRouteImageUrls: vi.fn(),
  removeRouteImageFolder: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({ env: { NODE_ENV: "test" } }));
vi.mock("~/server/db", () => ({
  db: {
    query: { routes: { findFirst } },
    select,
    update,
    delete: remove,
    transaction,
    insert,
  },
}));
vi.mock("~/server/auth", () => ({ auth: vi.fn() }));
vi.mock("~/server/features/route/images/repository", () => ({
  findOwnedRouteImages,
  findFirstRouteImages: findFirstRouteImagesMock,
}));
vi.mock("~/server/features/route/images/client", () => ({
  signRouteImageUrls,
  removeRouteImageFolder,
}));
vi.mock("~/server/features/direction/client", () => ({ computeRoute }));
vi.mock("~/server/quota/service", () => ({
  hasQuotaRemaining,
  incrementQuota,
}));

const points = [
  { lat: 35, lng: 135 },
  { lat: 36, lng: 136 },
];
const now = new Date("2026-11-11T12:00:00Z");
const savedRoute = {
  id: 1,
  status: "completed",
  title: "朝のルート",
  points: JSON.stringify(points),
  createdById: "owner",
  createdAt: new Date("2026-10-24T00:00:00Z"),
  updatedAt: null,
} satisfies Omit<
  typeof routes.$inferSelect,
  keyof RouteDirectionSnapshot | "distanceCategory"
>;
const snapshot: RouteDirectionSnapshot = {
  directionSource: "routes_api",
  encodedPolyline: encode(points.map(({ lat, lng }) => [lat, lng])),
  distanceMeters: 1200,
  duration: "600s",
  directionCalculatedAt: now,
  directionPointsHash: getRoutePointsHash(points),
};
const routeWithCache = {
  ...savedRoute,
  ...snapshot,
  distanceCategory: null,
} satisfies typeof routes.$inferSelect;
const emptyCache = {
  encodedPolyline: null,
  distanceMeters: null,
  duration: null,
  directionSource: null,
  directionCalculatedAt: null,
  directionPointsHash: null,
};
const routeWithoutCache = {
  ...savedRoute,
  ...emptyCache,
  distanceCategory: null,
};

function failAfterRequest(error: Error) {
  computeRoute.mockImplementation(
    (_input: unknown, onRequestStarted?: () => void) => {
      onRequestStarted?.();
      throw error;
    },
  );
}

function createCaller(userId: string | null = "owner") {
  return routeRouter.createCaller({
    db,
    headers: new Headers(),
    session: userId
      ? { user: { id: userId, isAdmin: false }, expires: "2099-01-01" }
      : null,
  });
}
const updateInput = { id: 1, points };

beforeEach(() => {
  vi.resetAllMocks();
  hasQuotaRemaining.mockResolvedValue(true);
  findOwnedRouteImages.mockResolvedValue([]);
  findFirstRouteImagesMock.mockResolvedValue([]);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
  transaction.mockImplementation(
    async (callback: (tx: typeof db) => Promise<unknown>) => callback(db),
  );
  findFirst.mockResolvedValue(savedRoute);
  select.mockReturnValue({ from: selectFrom });
  selectFrom.mockReturnValue({ where: selectWhere });
  previewLimit.mockResolvedValue([]);
  selectWhere.mockReturnValue({ for: lock, limit: previewLimit });
  lock.mockResolvedValue([routeWithCache]);
  update.mockReturnValue({ set: updateSet });
  updateSet.mockReturnValue({ where: updateWhere });
  updateWhere.mockReturnValue({
    returning: vi.fn().mockResolvedValue([{ id: 1 }]),
  });
  remove.mockReturnValue({ where: removeWhere });
  insert.mockReturnValue({ values: insertValues });
  insertValues.mockReturnValue({ returning: insertReturning });
  insertReturning.mockResolvedValue([routeWithoutCache]);
  computeRoute.mockResolvedValue({
    encodedPolyline: snapshot.encodedPolyline,
    distanceMeters: 1500,
    duration: "700s",
    path: points,
  });
});
afterEach(() => vi.useRealTimers());

describe("route.getByUser", () => {
  it("保存済み距離を含む一覧項目だけを返し、経路を再計算しない", async () => {
    const { id, title, createdById, createdAt, updatedAt } = savedRoute;
    const listRoute = {
      id,
      title,
      createdById,
      createdAt,
      updatedAt,
      distanceMeters: snapshot.distanceMeters,
    };
    selectWhere.mockResolvedValue([listRoute]);

    await expect(createCaller().getByUser()).resolves.toEqual([
      { ...listRoute, thumbnailUrl: null },
    ]);
    expect(signRouteImageUrls).not.toHaveBeenCalled();
    expect(select).toHaveBeenCalledWith(
      expect.objectContaining({
        id: routes.id,
        title: routes.title,
        distanceMeters: routes.distanceMeters,
        createdById: routes.createdById,
        createdAt: routes.createdAt,
        updatedAt: routes.updatedAt,
      }),
    );
    expect(computeRoute).not.toHaveBeenCalled();
    expect(selectFrom).toHaveBeenCalledWith(routes);
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.createdById, "owner"), eq(routes.status, "completed")),
    );
  });

  it("所有者とルートIDを絞り、表示順とIDで各ルートの先頭を選ぶ", async () => {
    const { findFirstRouteImages } = await vi.importActual<
      typeof ImageRepository
    >("~/server/features/route/images/repository");
    const query = findFirstRouteImages(drizzle.mock(), "owner", [1, 2]).toSQL();
    expect(query.sql).toContain(
      'select distinct on ("tabirun_route_images"."route_id")',
    );
    expect(query.sql).toContain(
      '"tabirun_route_images"."route_id" in ($1, $2)',
    );
    expect(query.sql).toContain('"tabirun_route"."created_by" = $3');
    expect(query.sql).toContain(
      'order by "tabirun_route_images"."route_id" asc, "tabirun_route_images"."sort_order" asc, "tabirun_route_images"."id" asc',
    );
    expect(query.params).toEqual([1, 2, "owner"]);
  });

  it("一覧のサムネイルを一括署名し、元のStorageパスは公開しない", async () => {
    const firstPath = "routes/owner/1/first.webp";
    const secondPath = "routes/owner/2/first.webp";
    const firstUrl = "https://storage.example.test/first?token=signed";
    const secondUrl = "https://storage.example.test/second?token=signed";
    selectWhere.mockResolvedValue([
      { ...savedRoute, id: 2 },
      savedRoute,
      { ...savedRoute, id: 3 },
    ]);
    findFirstRouteImagesMock.mockResolvedValue([
      { routeId: 1, storagePath: firstPath },
      { routeId: 2, storagePath: secondPath },
    ]);
    signRouteImageUrls.mockResolvedValue(
      new Map([
        [firstPath, firstUrl],
        [secondPath, secondUrl],
      ]),
    );

    await expect(createCaller().getByUser()).resolves.toEqual([
      { ...savedRoute, id: 2, thumbnailUrl: secondUrl },
      { ...savedRoute, thumbnailUrl: firstUrl },
      { ...savedRoute, id: 3, thumbnailUrl: null },
    ]);
    expect(findFirstRouteImagesMock).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      [2, 1, 3],
    );
    expect(signRouteImageUrls).toHaveBeenCalledExactlyOnceWith([
      firstPath,
      secondPath,
    ]);
  });

  it("サムネイルの署名に失敗してもルート一覧を返す", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    selectWhere.mockResolvedValue([savedRoute]);
    findFirstRouteImagesMock.mockResolvedValue([
      { routeId: 1, storagePath: "routes/owner/1/first.webp" },
    ]);
    signRouteImageUrls.mockRejectedValue(new Error("Storage unavailable"));
    try {
      await expect(createCaller().getByUser()).resolves.toEqual([
        { ...savedRoute, thumbnailUrl: null },
      ]);
      expect(log).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });

  it("別のユーザーでも、そのログインユーザーの所有者条件で取得する", async () => {
    selectWhere.mockResolvedValue([]);

    await expect(createCaller("other").getByUser()).resolves.toEqual([]);
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.createdById, "other"), eq(routes.status, "completed")),
    );
  });

  it("ルート未登録なら空の一覧を返す", async () => {
    selectWhere.mockResolvedValue([]);

    await expect(createCaller().getByUser()).resolves.toEqual([]);
    expect(findFirstRouteImagesMock).not.toHaveBeenCalled();
  });

  it("未ログインでは一覧を取得しない", async () => {
    await expect(createCaller(null).getByUser()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(select).not.toHaveBeenCalled();
  });
});

describe("route.getById", () => {
  it("ロック取得を待ってから、その1回で読んだ最新の行を返す", async () => {
    let release: ((rows: (typeof routeWithCache)[]) => void) | undefined;
    let notifyEntered: (() => void) | undefined;
    const entered = new Promise<void>((resolve) => {
      notifyEntered = resolve;
    });
    const waiting = new Promise<(typeof routeWithCache)[]>((resolve) => {
      release = resolve;
    });
    lock.mockImplementation(() => {
      notifyEntered?.();
      return waiting;
    });
    const pending = createCaller().getById({ id: 1 });
    await entered;
    expect(computeRoute).not.toHaveBeenCalled();
    release?.([{ ...routeWithCache, title: "ロック取得後のルート" }]);
    await expect(pending).resolves.toMatchObject({
      title: "ロック取得後のルート",
      direction: { distanceMeters: 1200 },
    });
    expect(select).toHaveBeenCalledOnce();
    expect(transaction).toHaveBeenCalledOnce();
    expect(findFirst).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("所有者にはストレージパスを含めず画像の署名URLを返す", async () => {
    const storagePath = "routes/owner/1/image.webp";
    const url = "https://storage.example.test/signed-image";
    findOwnedRouteImages.mockResolvedValue([
      { id: 7, sortOrder: 0, storagePath },
    ]);
    signRouteImageUrls.mockResolvedValue(new Map([[storagePath, url]]));

    await expect(createCaller().getById({ id: 1 })).resolves.toMatchObject({
      images: [{ id: 7, sortOrder: 0, url }],
    });
    expect(signRouteImageUrls).toHaveBeenCalledWith([storagePath]);
  });

  it("画像の署名URL発行に失敗しても全画像のURLをnullにして詳細を返す", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    findOwnedRouteImages.mockResolvedValue([
      { id: 7, sortOrder: 0, storagePath: "routes/owner/1/first.webp" },
      { id: 8, sortOrder: 1, storagePath: "routes/owner/1/second.webp" },
    ]);
    signRouteImageUrls.mockRejectedValue(new Error("Storage unavailable"));

    try {
      await expect(createCaller().getById({ id: 1 })).resolves.toMatchObject({
        images: [
          { id: 7, sortOrder: 0, url: null },
          { id: 8, sortOrder: 1, url: null },
        ],
      });
      expect(log).toHaveBeenCalledExactlyOnceWith(
        "route images signing failed",
      );
    } finally {
      log.mockRestore();
    }
  });

  it("IDと所有者の条件で取得し、保存済みの経路を返す", async () => {
    await expect(createCaller().getById({ id: 1 })).resolves.toEqual({
      ...savedRoute,
      points,
      direction: { ...snapshot, path: points },
      directionErrorCode: null,
      images: [],
      maxImagesPerRoute: 10,
    });
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "owner")),
    );
    expect(lock).toHaveBeenCalledWith("update");
    expect(select).toHaveBeenCalledOnce();
    expect(transaction).toHaveBeenCalledOnce();
    expect(findFirst).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
    expect(hasQuotaRemaining).not.toHaveBeenCalled();
    expect(incrementQuota).not.toHaveBeenCalled();
  });

  it.each([
    emptyCache,
    {
      directionCalculatedAt: new Date(
        now.getTime() - ROUTE_DIRECTION_CACHE_MAX_AGE_MS,
      ),
    },
  ])(
    "未計算・期限切れなら1回だけ取得し、次回は再利用する（%#）",
    async (cache) => {
      lock.mockResolvedValue([{ ...routeWithCache, ...cache }]);
      const first = await createCaller().getById({ id: 1 });
      expect(first.direction?.distanceMeters).toBe(1500);
      expect(updateSet).toHaveBeenCalledWith(
        expect.objectContaining({
          directionSource: "routes_api",
          directionPointsHash: getRoutePointsHash(points),
          updatedAt: sql`${routes.updatedAt}`,
        }),
      );
      lock.mockResolvedValue([{ ...savedRoute, ...first.direction }]);
      await expect(createCaller().getById({ id: 1 })).resolves.toEqual(first);
      expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
        {
          routePoints: points,
        },
        expect.any(Function),
      );
      expect(incrementQuota).toHaveBeenCalledOnce();
    },
  );

  it("他人のルートは所有者条件で除外し、計算も保存もしない", async () => {
    lock.mockResolvedValue([]);
    await expect(
      createCaller("other").getById({ id: 1 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(findOwnedRouteImages).not.toHaveBeenCalled();
    expect(signRouteImageUrls).not.toHaveBeenCalled();
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "other")),
    );
    expect(computeRoute).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("存在しないIDはNOT_FOUNDを返す", async () => {
    lock.mockResolvedValue([]);
    await expect(createCaller().getById({ id: 999 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("未ログインではDBにアクセスしない", async () => {
    await expect(createCaller(null).getById({ id: 1 })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("不正なIDは拒否し、DBにアクセスしない", async () => {
    await expect(createCaller().getById({ id: 0 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each(["invalid-json", JSON.stringify([{ lat: "invalid", lng: 135 }])])(
    "不正な地点データは返さない（%#）",
    async (invalidPoints) => {
      lock.mockResolvedValue([
        {
          ...routeWithCache,
          points: invalidPoints,
        },
      ]);
      await expect(createCaller().getById({ id: 1 })).rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
      });
      expect(computeRoute).not.toHaveBeenCalled();
    },
  );

  it.each(["BAD_REQUEST", "NOT_FOUND", "INTERNAL_SERVER_ERROR"] as const)(
    "Googleの%sはルート自体の失敗にせず、詳細を隠した経路エラーとして返す",
    async (code) => {
      lock.mockResolvedValue([routeWithoutCache]);
      failAfterRequest(
        new TRPCError({ code, message: "private-provider-detail" }),
      );
      const result = await createCaller().getById({ id: 1 });
      expect(result).toEqual({
        ...savedRoute,
        points,
        images: [],
        maxImagesPerRoute: 10,
        direction: null,
        directionErrorCode: "INTERNAL_SERVER_ERROR",
      });
      expect(JSON.stringify(result)).not.toContain("private-provider-detail");
      expect(update).not.toHaveBeenCalled();
      expect(incrementQuota).toHaveBeenCalledExactlyOnceWith(
        db,
        "owner",
        "direction",
      );
    },
  );

  it("クォータ上限時もルートを返し、直線結果として保存する", async () => {
    lock.mockResolvedValue([routeWithoutCache]);
    hasQuotaRemaining.mockResolvedValue(false);
    await expect(createCaller().getById({ id: 1 })).resolves.toMatchObject({
      id: 1,
      direction: {
        directionSource: "straight_line",
        path: points,
        distanceMeters: null,
      },
      directionErrorCode: null,
    });
    expect(computeRoute).not.toHaveBeenCalled();
    expect(incrementQuota).not.toHaveBeenCalled();
  });

  it("DB障害は経路取得失敗に変換せず、失敗として返す", async () => {
    lock.mockResolvedValue([routeWithoutCache]);
    hasQuotaRemaining.mockRejectedValue(new Error("db failed"));
    await expect(createCaller().getById({ id: 1 })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
  });
});

describe("下書きと分割した更新API", () => {
  it.each(["createDraft", "updatePoints"] as const)(
    "%sは利用枠がなければ経路APIを呼ばず、直線として保存する",
    async (operation) => {
      hasQuotaRemaining.mockResolvedValue(false);
      const caller = createCaller();
      if (operation === "createDraft") {
        await expect(caller.createDraft({ points })).resolves.toEqual({
          id: 1,
        });
      } else {
        await caller.updatePoints({
          id: 1,
          points: [...points, { lat: 37, lng: 137 }],
        });
      }
      expect(updateSet).toHaveBeenLastCalledWith(
        expect.objectContaining({
          directionSource: "straight_line",
          encodedPolyline: null,
          distanceMeters: null,
          distanceCategory: null,
        }),
      );
      expect(previewLimit).toHaveBeenCalled();
      expect(computeRoute).not.toHaveBeenCalled();
      expect(incrementQuota).not.toHaveBeenCalled();
    },
  );

  it("日付ベースの仮名で下書きを保存し、経路を保存してIDを返す", async () => {
    insertReturning.mockResolvedValue([
      { ...routeWithoutCache, status: "draft" },
    ]);
    await expect(createCaller().createDraft({ points })).resolves.toEqual({
      id: 1,
    });
    expect(insertValues).toHaveBeenCalledWith({
      title: "2026/11/11のルート",
      points: JSON.stringify(points),
      createdById: "owner",
      status: "draft",
    });
    expect(computeRoute).toHaveBeenCalledOnce();
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        distanceMeters: 1500,
        distanceCategory: "short",
      }),
    );
  });

  it("経路取得に失敗しても下書きのIDを返す", async () => {
    failAfterRequest(new TRPCError({ code: "INTERNAL_SERVER_ERROR" }));
    await expect(createCaller().createDraft({ points })).resolves.toEqual({
      id: 1,
    });
    expect(updateSet).not.toHaveBeenCalled();
  });

  it("仮名の日付はサーバーのタイムゾーンに依存せず日本時間で付ける", async () => {
    vi.setSystemTime(new Date("2026-11-11T16:00:00Z"));
    await createCaller().createDraft({ points });
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ title: "2026/11/12のルート" }),
    );
  });

  it("登録行が返らない場合は失敗する", async () => {
    insertReturning.mockResolvedValue([]);
    await expect(createCaller().createDraft({ points })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("地点だけを変え、名前と状態を保持して経路を再計算する", async () => {
    const nextPoints = [...points, { lat: 37, lng: 137 }];
    await createCaller().updatePoints({ id: 1, points: nextPoints });
    expect(updateSet).toHaveBeenNthCalledWith(1, {
      points: JSON.stringify(nextPoints),
      updatedAt: now,
      ...emptyCache,
      distanceCategory: null,
    });
    expect(updateWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "owner")),
    );
    expect(computeRoute).toHaveBeenCalledOnce();
  });

  it("同じ地点なら更新も経路計算もしない", async () => {
    await createCaller().updatePoints({ id: 1, points });
    expect(updateSet).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("地点更新の経路取得に失敗しても、変更地点を保存して古い区分を解除する", async () => {
    lock.mockResolvedValue([{ ...routeWithCache, distanceCategory: "short" }]);
    failAfterRequest(new TRPCError({ code: "INTERNAL_SERVER_ERROR" }));
    const nextPoints = [...points, { lat: 37, lng: 137 }];
    await expect(
      createCaller().updatePoints({ id: 1, points: nextPoints }),
    ).resolves.toBeUndefined();
    expect(updateSet).toHaveBeenCalledExactlyOnceWith({
      points: JSON.stringify(nextPoints),
      updatedAt: now,
      ...emptyCache,
      distanceCategory: null,
    });
  });

  it.each(["updatePoints", "complete"] as const)(
    "%sはロック取得後の更新0件もNOT_FOUNDにする",
    async (operation) => {
      lock.mockResolvedValue([{ ...routeWithCache, status: "draft" }]);
      updateWhere.mockReturnValue({ returning: vi.fn().mockResolvedValue([]) });
      const caller = createCaller();
      await expect(
        operation === "complete"
          ? caller.complete({ id: 1 })
          : caller.updatePoints({
              id: 1,
              points: [...points, { lat: 37, lng: 137 }],
            }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(computeRoute).not.toHaveBeenCalled();
    },
  );

  it("名前だけを更新し、状態と経路は変えない", async () => {
    await createCaller().updateDetails({ id: 1, title: "  新しい名前  " });
    expect(updateSet).toHaveBeenCalledExactlyOnceWith({
      title: "新しい名前",
      updatedAt: now,
    });
    expect(updateWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "owner")),
    );
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("下書きを完了にし、完了済みなら更新しない", async () => {
    lock.mockResolvedValueOnce([{ ...routeWithCache, status: "draft" }]);
    await createCaller().complete({ id: 1 });
    expect(updateSet).toHaveBeenCalledExactlyOnceWith({
      status: "completed",
      updatedAt: now,
    });
    expect(updateWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "owner")),
    );
    await createCaller().complete({ id: 1 });
    expect(updateSet).toHaveBeenCalledOnce();
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("下書きの詳細にも状態と保存済みの距離を返す", async () => {
    lock.mockResolvedValue([{ ...routeWithCache, status: "draft" }]);
    await expect(createCaller().getById({ id: 1 })).resolves.toMatchObject({
      status: "draft",
      direction: { distanceMeters: 1200 },
    });
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("経路のない下書きを取得すると再計算する", async () => {
    lock.mockResolvedValue([{ ...routeWithoutCache, status: "draft" }]);
    await expect(createCaller().getById({ id: 1 })).resolves.toMatchObject({
      status: "draft",
      direction: { distanceMeters: 1500 },
    });
    expect(computeRoute).toHaveBeenCalledOnce();
  });

  it("下書き一覧は本人とdraftで絞り、未更新なら作成日時で並べる", async () => {
    const orderBy = vi.fn().mockResolvedValue([]);
    selectWhere.mockReturnValue({ orderBy });
    await expect(createCaller("other").getDrafts()).resolves.toEqual([]);
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.createdById, "other"), eq(routes.status, "draft")),
    );
    expect(orderBy).toHaveBeenCalledWith(
      desc(sql`coalesce(${routes.updatedAt}, ${routes.createdAt})`),
      desc(routes.id),
    );
  });

  it.each(["updatePoints", "updateDetails", "complete"] as const)(
    "%sは他人のルートをNOT_FOUNDとして扱う",
    async (operation) => {
      lock.mockResolvedValue([]);
      updateWhere.mockReturnValue({ returning: vi.fn().mockResolvedValue([]) });
      const caller = createCaller("other");
      const pending =
        operation === "updatePoints"
          ? caller.updatePoints({ id: 1, points })
          : operation === "updateDetails"
            ? caller.updateDetails({ id: 1, title: "別人" })
            : caller.complete({ id: 1 });
      await expect(pending).rejects.toMatchObject({ code: "NOT_FOUND" });
      const where = operation === "updateDetails" ? updateWhere : selectWhere;
      expect(where).toHaveBeenCalledWith(
        and(eq(routes.id, 1), eq(routes.createdById, "other")),
      );
      expect(computeRoute).not.toHaveBeenCalled();
    },
  );

  it("新しいAPIはすべてログインを要求する", async () => {
    const caller = createCaller(null);
    await Promise.all(
      [
        caller.createDraft({ points }),
        caller.updatePoints({ id: 1, points }),
        caller.updateDetails({ id: 1, title: "名前" }),
        caller.complete({ id: 1 }),
        caller.getDrafts(),
      ].map((pending) =>
        expect(pending).rejects.toMatchObject({ code: "UNAUTHORIZED" }),
      ),
    );
    expect(select).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});

describe("route.delete", () => {
  it("自分のルートはIDと所有者の両方を条件に削除する", async () => {
    removeWhere.mockReturnValue({
      returning: vi.fn().mockResolvedValue([{ id: 1 }]),
    });

    await expect(createCaller().delete({ id: 1 })).resolves.toBeUndefined();

    expect(remove).toHaveBeenCalledWith(routes);
    expect(removeRouteImageFolder).toHaveBeenCalledWith("routes/owner/1");
    expect(removeWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "owner")),
    );
  });

  it("他人のルートは所有者条件で削除せず NOT_FOUND を返す", async () => {
    removeWhere.mockReturnValue({ returning: vi.fn().mockResolvedValue([]) });

    await expect(createCaller("other").delete({ id: 1 })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
    expect(removeWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "other")),
    );
    expect(removeWhere).toHaveBeenCalledOnce();
    expect(removeRouteImageFolder).not.toHaveBeenCalled();
  });

  it("存在しないルートは NOT_FOUND を返す", async () => {
    removeWhere.mockReturnValue({ returning: vi.fn().mockResolvedValue([]) });

    await expect(createCaller().delete({ id: 999 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(removeWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 999), eq(routes.createdById, "owner")),
    );
  });

  it("未ログインでは削除しない", async () => {
    await expect(createCaller(null).delete({ id: 1 })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("route.createDraft", () => {
  it("27地点を受け入れて保存・計算する", async () => {
    const limitPoints = Array.from({ length: 27 }, (_, index) => ({
      lat: 35 + index / 100,
      lng: 135,
    }));
    insertReturning.mockResolvedValue([
      { ...routeWithoutCache, points: JSON.stringify(limitPoints) },
    ]);
    await expect(
      createCaller().createDraft({ points: limitPoints }),
    ).resolves.toEqual({ id: 1 });
    expect(insertValues).toHaveBeenCalledWith({
      title: "2026/11/11のルート",
      status: "draft",
      points: JSON.stringify(limitPoints),
      createdById: "owner",
    });
    expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
      { routePoints: limitPoints },
      expect.any(Function),
    );
  });

  it("28地点は入力検証で拒否し、DB変更・経路計算を行わない", async () => {
    const tooManyPoints = Array.from({ length: 28 }, (_, index) => ({
      lat: 35 + index / 100,
      lng: 135,
    }));
    await expect(
      createCaller().createDraft({ points: tooManyPoints }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(transaction).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
    expect(incrementQuota).not.toHaveBeenCalled();
  });

  it("クライアントの計算結果を使わず、サーバーで計算して保存する", async () => {
    lock.mockResolvedValue([routeWithoutCache]);
    const input = {
      title: "朝のルート",
      points,
      encodedPolyline: "forged-line",
      distanceMeters: 1,
      directionSource: "routes_api",
    };
    await expect(createCaller().createDraft(input)).resolves.toEqual({ id: 1 });
    expect(insertValues).toHaveBeenCalledWith({
      title: "2026/11/11のルート",
      status: "draft",
      points: JSON.stringify(points),
      createdById: "owner",
    });
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        encodedPolyline: snapshot.encodedPolyline,
        distanceMeters: 1500,
      }),
    );
    expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
      {
        routePoints: points,
      },
      expect.any(Function),
    );
    expect(incrementQuota).toHaveBeenCalledOnce();
    expect(selectFrom).toHaveBeenCalledWith(directionPreviewCache);
    expect(updateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ encodedPolyline: "forged-line" }),
    );
    expect(updateSet).not.toHaveBeenCalledWith(
      expect.objectContaining({ distanceMeters: 1 }),
    );
    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it("上限到達時もルートを保存し、直線として扱う", async () => {
    lock.mockResolvedValue([routeWithoutCache]);
    hasQuotaRemaining.mockResolvedValue(false);
    await expect(createCaller().createDraft({ points })).resolves.toEqual({
      id: 1,
    });
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({
        directionSource: "straight_line",
        encodedPolyline: null,
      }),
    );
    expect(computeRoute).not.toHaveBeenCalled();
    expect(incrementQuota).not.toHaveBeenCalled();
  });

  it("Googleの障害でも登録地点の保存は成功させ、不正な経路は保存しない", async () => {
    lock.mockResolvedValue([routeWithoutCache]);
    failAfterRequest(new TRPCError({ code: "BAD_REQUEST" }));
    await expect(createCaller().createDraft({ points })).resolves.toEqual({
      id: 1,
    });
    expect(insertValues).toHaveBeenCalledOnce();
    expect(updateSet).not.toHaveBeenCalled();
    expect(incrementQuota).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      "direction",
    );
  });

  it("未ログインでは作成も計算もしない", async () => {
    await expect(
      createCaller(null).createDraft({ points }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(transaction).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("DBへの作成失敗を成功として返さない", async () => {
    insertReturning.mockRejectedValue(new Error("db failed"));
    await expect(createCaller().createDraft({ points })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(computeRoute).not.toHaveBeenCalled();
  });
});

describe("route.updatePoints", () => {
  it("27地点を受け入れて保存・計算する", async () => {
    const limitPoints = Array.from({ length: 27 }, (_, index) => ({
      lat: 35 + index / 100,
      lng: 135,
    }));
    await expect(
      createCaller().updatePoints({ ...updateInput, points: limitPoints }),
    ).resolves.toBeUndefined();
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({ points: JSON.stringify(limitPoints) }),
    );
    expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
      { routePoints: limitPoints },
      expect.any(Function),
    );
  });

  it("28地点は入力検証で拒否し、DB変更・経路計算を行わない", async () => {
    const tooManyPoints = Array.from({ length: 28 }, (_, index) => ({
      lat: 35 + index / 100,
      lng: 135,
    }));
    await expect(
      createCaller().updatePoints({ ...updateInput, points: tooManyPoints }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(transaction).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
    expect(incrementQuota).not.toHaveBeenCalled();
  });

  it.each([routeWithCache, routeWithoutCache])(
    "タイトルだけの変更では保存値の有無によらず再計算しない（%#）",
    async (existing) => {
      lock.mockResolvedValue([existing]);
      const input = {
        id: 1,
        title: "夕方のルート",
        encodedPolyline: "forged-line",
        directionPointsHash: "forged-hash",
      };
      await expect(
        createCaller().updateDetails(input),
      ).resolves.toBeUndefined();
      expect(updateSet).toHaveBeenCalledExactlyOnceWith({
        title: input.title,
        updatedAt: now,
      });
      expect(updateWhere).toHaveBeenCalledWith(
        and(eq(routes.id, 1), eq(routes.createdById, "owner")),
      );
      expect(hasQuotaRemaining).not.toHaveBeenCalled();
      expect(computeRoute).not.toHaveBeenCalled();
      expect(incrementQuota).not.toHaveBeenCalled();
    },
  );

  it("地点変更時は古い保存値を消し、新しい地点で計算して保存する", async () => {
    const changed = [...points].reverse();
    lock.mockResolvedValueOnce([routeWithCache]);
    await expect(
      createCaller().updatePoints({ ...updateInput, points: changed }),
    ).resolves.toBeUndefined();
    expect(updateSet).toHaveBeenNthCalledWith(1, {
      points: JSON.stringify(changed),
      updatedAt: now,
      ...emptyCache,
      distanceCategory: null,
    });
    expect(updateSet).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        directionPointsHash: getRoutePointsHash(changed),
        encodedPolyline: snapshot.encodedPolyline,
        distanceCategory: "short",
      }),
    );
    expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
      {
        routePoints: changed,
      },
      expect.any(Function),
    );
    expect(incrementQuota).toHaveBeenCalledOnce();
    expect(select).toHaveBeenCalledTimes(2);
    expect(lock).toHaveBeenCalledOnce();
    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it("地点変更後の計算失敗時も変更は保存し、旧経路は残さない", async () => {
    const changed = [...points].reverse();
    lock.mockResolvedValueOnce([routeWithCache]);
    failAfterRequest(new TRPCError({ code: "NOT_FOUND" }));
    await expect(
      createCaller().updatePoints({ ...updateInput, points: changed }),
    ).resolves.toBeUndefined();
    expect(updateSet).toHaveBeenCalledExactlyOnceWith({
      points: JSON.stringify(changed),
      updatedAt: now,
      ...emptyCache,
      distanceCategory: null,
    });
    expect(incrementQuota).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      "direction",
    );
  });

  it("他人のルートは所有者条件で除外し、変更も計算もしない", async () => {
    lock.mockResolvedValue([]);
    await expect(
      createCaller("other").updatePoints(updateInput),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 1), eq(routes.createdById, "other")),
    );
    expect(update).not.toHaveBeenCalled();
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("存在しないルートはNOT_FOUNDを返す", async () => {
    lock.mockResolvedValue([]);
    await expect(
      createCaller().updatePoints({ ...updateInput, id: 999 }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(selectWhere).toHaveBeenCalledWith(
      and(eq(routes.id, 999), eq(routes.createdById, "owner")),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("更新0件を成功として返さない", async () => {
    updateWhere.mockReturnValue({ returning: vi.fn().mockResolvedValue([]) });
    await expect(
      createCaller().updatePoints({
        ...updateInput,
        points: [...points].reverse(),
      }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(computeRoute).not.toHaveBeenCalled();
  });

  it("未ログインでは更新しない", async () => {
    await expect(
      createCaller(null).updatePoints(updateInput),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(transaction).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
});

describe.each(["createDraft", "updatePoints"] as const)(
  "route.%s の座標検証",
  (operation) => {
    it("範囲外の座標はBAD_REQUESTにし、保存・計算・計上を行わない", async () => {
      await expect(
        createCaller()[operation]({
          id: 1,
          points: [
            { lat: 90.001, lng: 0 },
            { lat: 0, lng: 0 },
          ],
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(transaction).not.toHaveBeenCalled();
      expect(insert).not.toHaveBeenCalled();
      expect(update).not.toHaveBeenCalled();
      expect(computeRoute).not.toHaveBeenCalled();
      expect(incrementQuota).not.toHaveBeenCalled();
    });

    it("境界値の地点を保存し、経路計算に渡す", async () => {
      const boundaryPoints = [
        { lat: -90, lng: -180 },
        { lat: 90, lng: 180 },
      ];
      insertReturning.mockResolvedValue([
        { ...routeWithoutCache, points: JSON.stringify(boundaryPoints) },
      ]);
      const result = await createCaller()[operation]({
        id: 1,
        points: boundaryPoints,
      });
      if (operation === "createDraft") expect(result).toEqual({ id: 1 });
      else expect(result).toBeUndefined();
      expect(
        operation === "createDraft" ? insertValues : updateSet,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ points: JSON.stringify(boundaryPoints) }),
      );
      expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
        { routePoints: boundaryPoints },
        expect.any(Function),
      );
      expect(incrementQuota).toHaveBeenCalledOnce();
    });
  },
);

describe.each(["createDraft", "updatePoints"] as const)(
  "route.%s のプレビュー使い回し",
  (operation) => {
    const previewPoints = [...points, { lat: 37, lng: 137 }];
    const previewCalculatedAt = new Date("2026-11-11T11:30:00.000Z");
    const previewPolyline = encode(
      previewPoints.map(({ lat, lng }) => [lat, lng]),
    );

    function previewCacheRow(
      savePoints: typeof points,
      overrides: Partial<typeof directionPreviewCache.$inferSelect> = {},
    ) {
      return {
        userId: "owner",
        pointsHash: getRoutePointsHash(savePoints),
        encodedPolyline: encode(savePoints.map(({ lat, lng }) => [lat, lng])),
        distanceMeters: 1200,
        duration: "600s",
        directionSource: "routes_api" as const,
        directionCalculatedAt: previewCalculatedAt,
        expiresAt: new Date("2026-11-11T12:30:00.000Z"),
        ...overrides,
      };
    }

    async function save(nextPoints: typeof points) {
      if (operation === "createDraft") {
        insertReturning.mockResolvedValue([
          { ...routeWithoutCache, points: JSON.stringify(nextPoints) },
        ]);
        await createCaller().createDraft({ points: nextPoints });
        return;
      }
      await createCaller().updatePoints({ id: 1, points: nextPoints });
    }

    it("同一地点のプレビューを計算日時ごと保存し、APIも利用回数も呼ばない", async () => {
      previewLimit.mockResolvedValue([previewCacheRow(previewPoints)]);
      await save(previewPoints);
      expect(updateSet).toHaveBeenCalledWith(
        expect.objectContaining({
          directionSource: "routes_api",
          encodedPolyline: previewPolyline,
          distanceMeters: 1200,
          distanceCategory: "short",
          duration: "600s",
          directionCalculatedAt: previewCalculatedAt,
          directionPointsHash: getRoutePointsHash(previewPoints),
        }),
      );
      expect(selectWhere).toHaveBeenCalledWith(
        and(
          eq(directionPreviewCache.userId, "owner"),
          eq(
            directionPreviewCache.pointsHash,
            getRoutePointsHash(previewPoints),
          ),
          gt(directionPreviewCache.expiresAt, now),
        ),
      );
      expect(remove).not.toHaveBeenCalled();
      expect(computeRoute).not.toHaveBeenCalled();
      expect(incrementQuota).not.toHaveBeenCalled();
      expect(hasQuotaRemaining).not.toHaveBeenCalled();
    });

    it.each([
      {
        label: "地点違い",
        row: () => previewCacheRow(points),
        nextPoints: previewPoints,
      },
      {
        label: "期限切れ",
        row: () => previewCacheRow(previewPoints, { expiresAt: now }),
        nextPoints: previewPoints,
      },
      {
        label: "別ユーザー",
        row: () => previewCacheRow(previewPoints, { userId: "other" }),
        nextPoints: previewPoints,
      },
    ])(
      "$labelのキャッシュは使わずサーバーで計算する",
      async ({ row, nextPoints }) => {
        previewLimit.mockResolvedValue([row()]);
        await save(nextPoints);
        expect(computeRoute).toHaveBeenCalledExactlyOnceWith(
          { routePoints: nextPoints },
          expect.any(Function),
        );
        expect(incrementQuota).toHaveBeenCalledOnce();
        expect(updateSet).toHaveBeenCalledWith(
          expect.objectContaining({
            distanceMeters: 1500,
            directionCalculatedAt: now,
          }),
        );
      },
    );

    it("残数が無くても有効なプレビューがあればroutes_apiを保存する", async () => {
      hasQuotaRemaining.mockResolvedValue(false);
      previewLimit.mockResolvedValue([previewCacheRow(previewPoints)]);
      await save(previewPoints);
      expect(updateSet).toHaveBeenCalledWith(
        expect.objectContaining({
          directionSource: "routes_api",
          distanceMeters: 1200,
          directionCalculatedAt: previewCalculatedAt,
        }),
      );
      expect(computeRoute).not.toHaveBeenCalled();
      expect(incrementQuota).not.toHaveBeenCalled();
      expect(hasQuotaRemaining).not.toHaveBeenCalled();
    });
  },
);

describe("プレビュー参照の失敗", () => {
  it.each(["createDraft", "updatePoints", "getById"] as const)(
    "%sは参照失敗でもトランザクションを続け、通常計算へ進む",
    async (operation) => {
      const secret = "relation tabirun_direction_preview_cache does not exist";
      previewLimit.mockRejectedValue(new Error(secret));
      const errorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      try {
        if (operation === "createDraft") {
          await expect(createCaller().createDraft({ points })).resolves.toEqual(
            { id: 1 },
          );
        } else if (operation === "updatePoints") {
          await expect(
            createCaller().updatePoints({
              id: 1,
              points: [...points, { lat: 37, lng: 137 }],
            }),
          ).resolves.toBeUndefined();
        } else {
          lock.mockResolvedValue([routeWithoutCache]);
          await expect(
            createCaller().getById({ id: 1 }),
          ).resolves.toMatchObject({ direction: { distanceMeters: 1500 } });
        }
        expect(computeRoute).toHaveBeenCalledOnce();
        expect(remove).not.toHaveBeenCalled();
        expect(errorSpy).toHaveBeenCalledWith(
          "direction preview cache read failed",
          "Error",
        );
        expect(JSON.stringify(errorSpy.mock.calls)).not.toContain(secret);
      } finally {
        errorSpy.mockRestore();
      }
    },
  );
});

describe("route.complete", () => {
  it("プレビューがあっても経路計算もキャッシュ参照もしない", async () => {
    previewLimit.mockResolvedValue([
      {
        userId: "owner",
        pointsHash: getRoutePointsHash(points),
        encodedPolyline: snapshot.encodedPolyline,
        distanceMeters: 1200,
        duration: "600s",
        directionSource: "routes_api",
        directionCalculatedAt: new Date("2026-11-11T11:30:00.000Z"),
        expiresAt: new Date("2026-11-11T12:30:00.000Z"),
      },
    ]);
    lock.mockResolvedValueOnce([{ ...routeWithCache, status: "draft" }]);
    await createCaller().complete({ id: 1 });
    expect(updateSet).toHaveBeenCalledExactlyOnceWith({
      status: "completed",
      updatedAt: now,
    });
    expect(computeRoute).not.toHaveBeenCalled();
    expect(incrementQuota).not.toHaveBeenCalled();
    expect(previewLimit).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});
