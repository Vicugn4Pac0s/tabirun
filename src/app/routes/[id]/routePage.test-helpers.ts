import { createElement, type ReactElement } from "react";
import type * as ProfileModule from "~/server/features/user/service";
import { TRPCError } from "@trpc/server";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const points = [
  { lat: 35, lng: 135 },
  { lat: 36, lng: 136 },
];

type RoutePageFixture = {
  id: number;
  title: string;
  points: { lat: number; lng: number }[];
  status?: "completed" | "draft";
};

export const completedRoutePage = {
  id: 1,
  title: "朝のルート",
  status: "completed" as const,
  points,
};

export const editableRoutePage = {
  id: 1,
  title: "朝のルート",
  points,
};

const { auth, getUserProfileSettings, getById, notFound, redirect } =
  vi.hoisted(() => ({
    auth: vi.fn(),
    getUserProfileSettings: vi.fn(),
    getById: vi.fn(),
    notFound: vi.fn(() => {
      throw new Error("NOT_FOUND_PAGE");
    }),
    redirect: vi.fn((path: string) => {
      throw new Error(`REDIRECT:${path}`);
    }),
  }));

vi.mock("~/frontend/features/user/screens/UserInitialProfile", () => ({
  UserInitialProfile: () => createElement("h1", null, "初期設定"),
}));
vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ auth }));
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("~/server/features/user/service", async (importOriginal) => ({
  ...(await importOriginal<typeof ProfileModule>()),
  getUserProfileSettings,
}));
vi.mock("~/trpc/server", () => ({ api: { route: { getById } } }));
vi.mock("next/navigation", () => ({ notFound, redirect }));

export { auth, getUserProfileSettings, getById, notFound, redirect };

export function installRoutePageDefaults(route: RoutePageFixture) {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.mockResolvedValue({ user: { id: "owner" } });
    getUserProfileSettings.mockResolvedValue({
      profileCompletedAt: new Date(),
    });
    getById.mockResolvedValue(route);
  });
  afterEach(cleanup);
}

export function describeRouteIdPageCases(options: {
  openPage: (id?: string) => Promise<ReactElement>;
  screenSpy: ReturnType<typeof vi.fn>;
  route: RoutePageFixture;
}) {
  const { openPage, screenSpy, route } = options;

  it("URLのIDから取得したルートを、選択storeなしで表示する", async () => {
    render(await openPage("123"));
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(getById).toHaveBeenCalledWith({ id: 123 });
    expect(
      screen.getByRole("heading", { name: "朝のルート" }),
    ).toBeInTheDocument();
    expect(screenSpy).toHaveBeenCalledWith(route);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("プロフィール行がない場合もルートを取得して表示する", async () => {
    getUserProfileSettings.mockResolvedValue(undefined);
    render(await openPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(getById).toHaveBeenCalledWith({ id: 1 });
    expect(
      screen.getByRole("heading", { name: "朝のルート" }),
    ).toBeInTheDocument();
  });

  it("未ログインではログイン案内をその場で表示する", async () => {
    auth.mockResolvedValue(null);
    render(await openPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "ログインが必要です" }),
    ).toBeInTheDocument();
    expect(getById).not.toHaveBeenCalled();
  });

  it("初期プロフィール未登録なら初期設定をその場で表示する", async () => {
    getUserProfileSettings.mockResolvedValue({ profileCompletedAt: null });
    render(await openPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "初期設定" }),
    ).toBeInTheDocument();
    expect(getById).not.toHaveBeenCalled();
  });

  it("不正なIDは404にする", async () => {
    await expect(openPage("abc")).rejects.toThrow("NOT_FOUND_PAGE");
    expect(getById).not.toHaveBeenCalled();
  });

  it("未ログインでも不正IDは404にする", async () => {
    auth.mockResolvedValue(null);
    await expect(openPage("abc")).rejects.toThrow("NOT_FOUND_PAGE");
    expect(getUserProfileSettings).not.toHaveBeenCalled();
  });

  it("取得対象がなければ404にする", async () => {
    getById.mockRejectedValue(new TRPCError({ code: "NOT_FOUND" }));
    await expect(openPage()).rejects.toThrow("NOT_FOUND_PAGE");
  });

  it("取得エラーを404として隠さない", async () => {
    const error = new Error("Database unavailable");
    getById.mockRejectedValue(error);
    await expect(openPage()).rejects.toBe(error);
    expect(notFound).not.toHaveBeenCalled();
  });
}
