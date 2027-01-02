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
        distanceCategory: "middle",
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
          distanceCategory: "middle",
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
    const card = screen.getByRole("link", { name: /朝のルート/ });
    expect(within(card).getByText("ミドル 5〜10km")).toBeInTheDocument();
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
  it("距離区分で絞り込み、すべてに戻すと未設定も元の順序で表示する", () => {
    routesQuery.mockReturnValue({
      routes: [
        { id: 1, title: "未設定", distanceCategory: null, thumbnailUrl: null },
        {
          id: 2,
          title: "長いコース",
          distanceCategory: "long",
          thumbnailUrl: null,
        },
        {
          id: 3,
          title: "短いコース",
          distanceCategory: "short",
          thumbnailUrl: null,
        },
      ],
      isLoading: false,
      error: null,
    });
    render(<Dashboard />);
    const filter = screen.getByRole("combobox", { name: "距離区分（目安）" });
    const region = within(screen.getByRole("region", { name: "登録ルート" }));
    const cardLinks = () =>
      within(region.getByRole("list"))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));

    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    expect(
      within(filter).queryByRole("option", { name: "未設定" }),
    ).not.toBeInTheDocument();

    fireEvent.change(filter, { target: { value: "short" } });
    expect(cardLinks()).toEqual(["/routes/3"]);
    expect(region.getByText("1件")).toBeVisible();
    fireEvent.change(filter, { target: { value: "middle" } });
    expect(region.queryByRole("list")).not.toBeInTheDocument();
    expect(
      region.getByText("この距離区分のルートはありません。"),
    ).toBeVisible();
    fireEvent.change(filter, { target: { value: "all" } });
    expect(cardLinks()).toEqual(["/routes/1", "/routes/2", "/routes/3"]);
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
