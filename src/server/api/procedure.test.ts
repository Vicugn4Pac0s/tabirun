import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { adminProcedure } from "./procedure";
import { createTRPCRouter } from "./trpc";

const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("~/env", () => ({ env: { NODE_ENV: "test" } }));
vi.mock("~/server/auth", () => ({ auth: vi.fn() }));
vi.mock("~/server/db", () => ({
  db: { query: { users: { findFirst } } },
}));

const runOperation = vi.fn(() => "allowed");
const router = createTRPCRouter({
  adminOperation: adminProcedure.query(runOperation),
});

function createCaller(userId: string | null = "requester") {
  return router.createCaller({
    db,
    headers: new Headers(),
    session: userId
      ? { user: { id: userId, isAdmin: false }, expires: "2099-01-01" }
      : null,
  });
}

beforeEach(() => vi.resetAllMocks());

describe("adminProcedure", () => {
  it("未ログインならDBも操作本体も呼ばずに拒否する", async () => {
    await expect(createCaller(null).adminOperation()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(findFirst).not.toHaveBeenCalled();
    expect(runOperation).not.toHaveBeenCalled();
  });

  it.each([
    { user: undefined, code: "UNAUTHORIZED" },
    { user: { isAdmin: false }, code: "FORBIDDEN" },
  ])("操作本体を呼ばずに $code を返す", async ({ user, code }) => {
    findFirst.mockResolvedValue(user);

    await expect(createCaller().adminOperation()).rejects.toMatchObject({
      code,
    });
    expect(runOperation).not.toHaveBeenCalled();
  });

  it("セッションのユーザーIDで管理者フラグを読み、管理者なら操作を実行する", async () => {
    findFirst.mockResolvedValue({ isAdmin: true });

    await expect(createCaller().adminOperation()).resolves.toBe("allowed");
    expect(findFirst).toHaveBeenCalledExactlyOnceWith({
      where: eq(users.id, "requester"),
      columns: { isAdmin: true },
    });
    expect(runOperation).toHaveBeenCalledOnce();
  });

  it("DBエラーを権限不足に変換せず、操作本体も呼ばない", async () => {
    findFirst.mockRejectedValue(new Error("DB unavailable"));

    await expect(createCaller().adminOperation()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
    });
    expect(runOperation).not.toHaveBeenCalled();
  });
});
