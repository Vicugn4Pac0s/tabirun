import type * as ProfileModule from "~/server/features/user/service";
import { TRPCError } from "@trpc/server";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RoutePreviewPage from "./page";

const {
  auth,
  getUserProfileSettings,
  getById,
  notFound,
  redirect,
  detailScreen,
} = vi.hoisted(() => ({
  detailScreen: vi.fn(),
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
  UserInitialProfile: () => <h1>初期設定</h1>,
}));
vi.mock("server-only", () => ({}));
vi.mock("~/frontend/features/route/screens/RoutePreviewMap", () => ({
  RoutePreviewMap: ({
    route,
  }: {
    route: { title: string; points: google.maps.LatLngLiteral[] };
  }) => {
    detailScreen(route);
    return <h1>{route.title}</h1>;
  },
}));
vi.mock("~/server/auth", () => ({ auth }));
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("~/server/features/user/service", async (importOriginal) => ({
  ...(await importOriginal<typeof ProfileModule>()),
  getUserProfileSettings,
}));
vi.mock("~/trpc/server", () => ({ api: { route: { getById } } }));
vi.mock("next/navigation", () => ({ notFound, redirect }));

const openPage = (id = "1") =>
  RoutePreviewPage({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "owner" } });
  getUserProfileSettings.mockResolvedValue({ profileCompletedAt: new Date() });
  getById.mockResolvedValue({
    id: 1,
    title: "朝のルート",
    status: "completed",
    points: [
      { lat: 35, lng: 135 },
      { lat: 36, lng: 136 },
    ],
  });
});
afterEach(cleanup);

describe("RoutePreviewPage", () => {
  it("URLのIDから取得したルートを、選択storeなしで表示する", async () => {
    render(await openPage("123"));
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(getById).toHaveBeenCalledWith({ id: 123 });
    expect(
      screen.getByRole("heading", { name: "朝のルート" }),
    ).toBeInTheDocument();
    expect(detailScreen).toHaveBeenCalledWith({
      id: 1,
      title: "朝のルート",
      status: "completed",
      points: [
        { lat: 35, lng: 135 },
        { lat: 36, lng: 136 },
      ],
    });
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

  it.each(["abc", "0", "-1", "1.5", "9007199254740992"])(
    "不正なID %s は404にする",
    async (id) => {
      await expect(openPage(id)).rejects.toThrow("NOT_FOUND_PAGE");
      expect(getById).not.toHaveBeenCalled();
    },
  );

  it("未ログインでも不正IDは404にする", async () => {
    auth.mockResolvedValue(null);
    await expect(openPage("abc")).rejects.toThrow("NOT_FOUND_PAGE");
    expect(getUserProfileSettings).not.toHaveBeenCalled();
  });

  it("下書きは閲覧せず詳細入力へ移す", async () => {
    getById.mockResolvedValue({
      id: 7,
      title: "下書き",
      status: "draft",
      points: [
        { lat: 35, lng: 135 },
        { lat: 36, lng: 136 },
      ],
    });
    await expect(openPage("7")).rejects.toThrow("REDIRECT:/routes/7/details");
    expect(redirect).toHaveBeenCalledWith("/routes/7/details");
    expect(detailScreen).not.toHaveBeenCalled();
    expect(notFound).not.toHaveBeenCalled();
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
});
