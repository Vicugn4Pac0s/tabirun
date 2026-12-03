import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encode } from "@googlemaps/polyline-codec";
import { lte } from "drizzle-orm";
import { db } from "~/server/db";
import { directionPreviewCache } from "~/server/db/schema";
import { getRoutePointsHash } from "~/server/features/direction/domain";
import {
  getDirection,
  tryGetDirection,
} from "~/server/features/direction/service";

const mocks = vi.hoisted(() => ({
  computeRoute: vi.fn(),
  incrementQuota: vi.fn(),
  insert: vi.fn(),
  values: vi.fn(),
  onConflictDoUpdate: vi.fn(),
  remove: vi.fn(),
  removeWhere: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("~/server/db", () => ({
  db: {
    insert: mocks.insert,
    delete: mocks.remove,
  },
}));
vi.mock("~/server/features/direction/client", () => ({
  computeRoute: mocks.computeRoute,
}));
vi.mock("~/server/quota/service", () => ({
  incrementQuota: mocks.incrementQuota,
}));

const input = {
  routePoints: [
    { lat: 35, lng: 135 },
    { lat: 36, lng: 136 },
  ],
} satisfies Parameters<typeof getDirection>[2];
const direction = {
  distanceMeters: 100,
  duration: "60s",
  encodedPolyline: null,
  path: [],
};

const now = new Date("2026-11-11T12:00:00.000Z");
const encodedPolyline = encode(
  input.routePoints.map(({ lat, lng }) => [lat, lng]),
);
const cacheableDirection = {
  distanceMeters: 100,
  duration: "60s",
  encodedPolyline,
  path: input.routePoints,
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.incrementQuota.mockResolvedValue(undefined);
  mocks.insert.mockReturnValue({ values: mocks.values });
  mocks.values.mockReturnValue({
    onConflictDoUpdate: mocks.onConflictDoUpdate,
  });
  mocks.onConflictDoUpdate.mockResolvedValue(undefined);
  mocks.remove.mockReturnValue({ where: mocks.removeWhere });
  mocks.removeWhere.mockResolvedValue(undefined);
});

describe("getDirection", () => {
  it("tryGetDirectionも成功時は経路を返し、1回だけ計上する", async () => {
    mocks.computeRoute.mockResolvedValue(direction);
    await expect(tryGetDirection(db, "owner", input)).resolves.toEqual(
      direction,
    );
    expect(mocks.incrementQuota).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      "direction",
    );
  });
  it.each([false, true])(
    "計算失敗をnullに変換でき、送信開始=%sに応じて計上する",
    async (started) => {
      const error = new Error("compute failure");
      mocks.computeRoute.mockImplementation(
        (_input: unknown, onRequestStarted: () => void) => {
          if (started) onRequestStarted();
          throw error;
        },
      );
      await expect(tryGetDirection(db, "owner", input)).resolves.toBeNull();
      expect(mocks.incrementQuota).toHaveBeenCalledTimes(started ? 1 : 0);
    },
  );

  it.each(["success", "failure"])(
    "null変換を指定しても通信%s後の計上DB障害は伝播する",
    async (result) => {
      mocks.computeRoute.mockImplementation(
        (_input: unknown, onRequestStarted: () => void) => {
          onRequestStarted();
          if (result === "failure") throw new Error("compute failure");
          return direction;
        },
      );
      const error = new Error("database failure");
      mocks.incrementQuota.mockRejectedValue(error);
      await expect(tryGetDirection(db, "owner", input)).rejects.toBe(error);
      expect(mocks.incrementQuota).toHaveBeenCalledExactlyOnceWith(
        db,
        "owner",
        "direction",
      );
    },
  );

  it("送信前の失敗は計上せず、元の例外を返す", async () => {
    const error = new Error("before request");
    mocks.computeRoute.mockRejectedValue(error);
    await expect(getDirection(db, "owner", input)).rejects.toBe(error);
    expect(mocks.incrementQuota).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("結果を受け取ったら1回計上して返す", async () => {
    mocks.computeRoute.mockResolvedValue(direction);
    await expect(getDirection(db, "owner", input)).resolves.toEqual(direction);
    expect(mocks.computeRoute).toHaveBeenCalledWith(
      input,
      expect.any(Function),
    );
    expect(mocks.incrementQuota).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      "direction",
    );
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("送信後の失敗は1回計上し、元の例外を返す", async () => {
    const error = new Error("network failure");
    mocks.computeRoute.mockImplementation(
      (_input: unknown, onRequestStarted: () => void) => {
        onRequestStarted();
        throw error;
      },
    );
    await expect(getDirection(db, "owner", input)).rejects.toBe(error);
    expect(mocks.incrementQuota).toHaveBeenCalledExactlyOnceWith(
      db,
      "owner",
      "direction",
    );
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it.each(["success", "failure"])(
    "通信の%s時も計上DB障害を伝播し、再計上しない",
    async (result) => {
      mocks.computeRoute.mockImplementation(
        (_input: unknown, onRequestStarted: () => void) => {
          onRequestStarted();
          if (result === "failure") throw new Error("network failure");
          return direction;
        },
      );
      const error = new Error("database failure");
      mocks.incrementQuota.mockRejectedValue(error);
      await expect(getDirection(db, "owner", input)).rejects.toBe(error);
      expect(mocks.incrementQuota).toHaveBeenCalledExactlyOnceWith(
        db,
        "owner",
        "direction",
      );
      expect(mocks.insert).not.toHaveBeenCalled();
    },
  );
});

describe("プレビューキャッシュ", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });
  afterEach(() => vi.useRealTimers());

  it("成功後に同一地点へupsertし、再プレビューで計算日時と期限を延ばす", async () => {
    mocks.computeRoute.mockResolvedValue(cacheableDirection);
    await expect(getDirection(db, "owner", input)).resolves.toEqual(
      cacheableDirection,
    );
    const cached = {
      encodedPolyline,
      distanceMeters: 100,
      duration: "60s",
      directionSource: "routes_api" as const,
      directionCalculatedAt: now,
      expiresAt: new Date("2026-11-11T13:00:00.000Z"),
    };
    expect(mocks.remove).toHaveBeenCalledWith(directionPreviewCache);
    expect(mocks.removeWhere).toHaveBeenCalledWith(
      lte(directionPreviewCache.expiresAt, now),
    );
    expect(mocks.values).toHaveBeenCalledWith({
      userId: "owner",
      pointsHash: getRoutePointsHash(input.routePoints),
      ...cached,
    });
    expect(mocks.onConflictDoUpdate).toHaveBeenCalledWith({
      target: [directionPreviewCache.userId, directionPreviewCache.pointsHash],
      set: cached,
    });

    const retriedAt = new Date("2026-11-11T12:30:00.000Z");
    vi.setSystemTime(retriedAt);
    await getDirection(db, "owner", input);
    expect(mocks.values).toHaveBeenLastCalledWith({
      userId: "owner",
      pointsHash: getRoutePointsHash(input.routePoints),
      ...cached,
      directionCalculatedAt: retriedAt,
      expiresAt: new Date("2026-11-11T13:30:00.000Z"),
    });
  });

  it("保存できない応答はキャッシュせず、プレビュー結果は返す", async () => {
    mocks.computeRoute.mockResolvedValue(direction);
    await expect(getDirection(db, "owner", input)).resolves.toEqual(direction);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("tryGetDirectionは成功してもプレビューキャッシュへ書かない", async () => {
    mocks.computeRoute.mockResolvedValue(cacheableDirection);
    await expect(tryGetDirection(db, "owner", input)).resolves.toEqual(
      cacheableDirection,
    );
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it.each(["delete", "insert"] as const)(
    "%sの失敗でもプレビュー応答は返し、内容はログに残さない",
    async (failed) => {
      mocks.computeRoute.mockResolvedValue(cacheableDirection);
      const secret = `polyline ${encodedPolyline}`;
      const error = new Error(secret);
      if (failed === "delete") mocks.removeWhere.mockRejectedValue(error);
      else mocks.onConflictDoUpdate.mockRejectedValue(error);
      const errorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      try {
        await expect(getDirection(db, "owner", input)).resolves.toEqual(
          cacheableDirection,
        );
        expect(errorSpy).toHaveBeenCalledExactlyOnceWith(
          "direction preview cache write failed",
          "Error",
        );
        expect(JSON.stringify(errorSpy.mock.calls)).not.toContain(
          encodedPolyline,
        );
      } finally {
        errorSpy.mockRestore();
      }
    },
  );
});
