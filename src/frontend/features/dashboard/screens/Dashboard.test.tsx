import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "./Dashboard";

const { routesQuery } = vi.hoisted(() => ({ routesQuery: vi.fn() }));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => null,
}));
vi.mock("~/frontend/features/user/api/useCurrentUserQuery", () => ({
  useCurrentUserQuery: () => ({
    user: { name: "ランナー", pace: "5:00" },
    isLoading: false,
    error: null,
  }),
}));
vi.mock("~/frontend/features/route/api/useRoutesQuery", () => ({
  useRoutesQuery: routesQuery,
}));
beforeEach(() => {
  routesQuery.mockReturnValue({
    routes: [
      {
        id: 123,
        title: "朝のルート",
        distanceMeters: 5200,
        createdAt: new Date("2026-10-24"),
        updatedAt: null,
      },
    ],
    isLoading: false,
    error: null,
  });
});

afterEach(cleanup);

describe("Dashboard", () => {
  it("登録ルートをID指定の詳細ページへのリンクとして表示する", () => {
    render(<Dashboard />);
    expect(
      screen.getByRole("heading", { name: "朝のルート" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "登録ルート" }),
    ).toBeInTheDocument();
    expect(screen.getByText("5.2")).toBeInTheDocument();
    expect(screen.getByText("目安 26分")).toBeInTheDocument();
    expect(screen.queryByText(/更新日/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\d+\s*地点/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /朝のルート/ })).toHaveAttribute(
      "href",
      "/routes/123",
    );
    expect(
      screen.getByRole("link", { name: "プロフィールを編集" }),
    ).toHaveAttribute("href", "/settings/profile");
    expect(
      screen.getByRole("link", { name: "新しいルートを作る" }),
    ).toHaveAttribute("href", "/routes/new");
  });
  it("ルート未登録時の作成リンクも新規作成画面へ向く", () => {
    routesQuery.mockReturnValue({ routes: [], isLoading: false, error: null });
    render(<Dashboard />);
    expect(screen.getByRole("link", { name: "ルートを作る" })).toHaveAttribute(
      "href",
      "/routes/new",
    );
  });
  it("読み込み中はカードや空状態を表示しない", () => {
    routesQuery.mockReturnValue({ routes: [], isLoading: true, error: null });
    render(<Dashboard />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "ルートを読み込み中...",
    );
    expect(
      screen.queryByText("最初のルートを作ってみましょう"),
    ).not.toBeInTheDocument();
  });
  it("取得失敗時はカードや空状態の代わりにエラーを表示する", () => {
    routesQuery.mockReturnValue({
      routes: [],
      isLoading: false,
      error: new Error("failed"),
    });
    render(<Dashboard />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "ルートを取得できませんでした。",
    );
    expect(
      screen.queryByText("最初のルートを作ってみましょう"),
    ).not.toBeInTheDocument();
  });
});
