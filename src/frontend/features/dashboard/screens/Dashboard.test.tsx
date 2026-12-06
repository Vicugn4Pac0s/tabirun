import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "./Dashboard";

const { routesQuery, userQuery, refreshThumbnailUrls } = vi.hoisted(() => ({
  routesQuery: vi.fn(),
  userQuery: vi.fn(),
  refreshThumbnailUrls: vi.fn(),
}));

vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => null,
}));
vi.mock("~/frontend/features/user/api/useCurrentUserQuery", () => ({
  useCurrentUserQuery: userQuery,
}));
vi.mock("~/frontend/features/route/api/useRoutesQuery", () => ({
  useRoutesQuery: routesQuery,
}));
beforeEach(() => {
  vi.clearAllMocks();
  userQuery.mockReturnValue({
    user: { name: "ランナー", pace: "5:00" },
    isLoading: false,
    error: null,
  });
  routesQuery.mockReturnValue({
    routes: [
      {
        id: 123,
        title: "朝のルート",
        distanceMeters: 5200,
        thumbnailUrl: null,
        createdAt: new Date("2026-10-24"),
        updatedAt: null,
      },
    ],
    isLoading: false,
    error: null,
    refreshThumbnailUrls,
  });
});

afterEach(cleanup);

describe("Dashboard", () => {
  it("サムネイルの読み込み失敗でルート一覧の署名URLを再取得する", () => {
    routesQuery.mockReturnValue({
      routes: [
        {
          id: 123,
          title: "朝のルート",
          distanceMeters: 5200,
          thumbnailUrl: "https://storage.example.test/route.webp?token=expired",
        },
      ],
      isLoading: false,
      error: null,
      refreshThumbnailUrls,
    });
    render(<Dashboard />);
    const card = screen.getByRole("link", { name: /朝のルート/ });
    const thumbnail = card.querySelector("img");
    if (!thumbnail) throw new Error("サムネイルが表示されていません");

    fireEvent.error(thumbnail);

    expect(refreshThumbnailUrls).toHaveBeenCalledOnce();
    expect(within(card).getByText("NO IMAGE")).toBeVisible();
  });

  it("ログイン後はプロフィールと件数を表示し、導入文は表示しない", () => {
    render(<Dashboard />);
    expect(
      screen.getByRole("heading", { level: 1, name: "登録ルート" }),
    ).toBeInTheDocument();
    const profile = within(
      screen.getByRole("region", { name: "プロフィール" }),
    );
    expect(
      profile.getByRole("heading", { name: "ランナー" }),
    ).toBeInTheDocument();
    expect(profile.getByText("設定ペース：5分00秒 / km")).toBeInTheDocument();
    expect(screen.getByText("1件")).toBeInTheDocument();
    expect(screen.queryByText("MY HOME")).not.toBeInTheDocument();
    expect(screen.queryByText("次は、どこを走ろう？")).not.toBeInTheDocument();
  });
  it("プロフィールがなければ既定名とペース未設定を表示する", () => {
    userQuery.mockReturnValue({ user: null, isLoading: false, error: null });
    render(<Dashboard />);
    const profile = within(
      screen.getByRole("region", { name: "プロフィール" }),
    );
    expect(
      profile.getByRole("heading", { name: "ランナー" }),
    ).toBeInTheDocument();
    expect(profile.getByText("設定ペース：未設定")).toBeInTheDocument();
  });
  it.each([
    { isLoading: true, error: null, role: "status", text: "読み込み中..." },
    {
      isLoading: false,
      error: new Error("failed"),
      role: "alert",
      text: "プロフィールを取得できませんでした。",
    },
  ])(
    "プロフィール取得中・失敗時も編集リンクを維持する（$role）",
    ({ isLoading, error, role, text }) => {
      userQuery.mockReturnValue({ user: null, isLoading, error });
      render(<Dashboard />);
      const profile = within(
        screen.getByRole("region", { name: "プロフィール" }),
      );
      expect(profile.getByRole(role)).toHaveTextContent(text);
      expect(
        profile.getByRole("link", { name: "プロフィールを編集" }),
      ).toHaveAttribute("href", "/settings/profile");
    },
  );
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
    expect(screen.queryByText(/^\d+件$/)).not.toBeInTheDocument();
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
    expect(screen.queryByText(/^\d+件$/)).not.toBeInTheDocument();
  });
});
