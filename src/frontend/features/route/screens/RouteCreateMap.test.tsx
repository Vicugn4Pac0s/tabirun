import type Link from "next/link";
import type { ComponentPropsWithoutRef } from "react";
import userEvent from "@testing-library/user-event";
import {
  act,
  waitFor,
  fireEvent,
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteCreateMap } from "./RouteCreateMap";

const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: errorToast, success: vi.fn() } }));

const { directionsQuery, createDraft, push, replace, refresh, draftsQuery } =
  vi.hoisted(() => ({
    directionsQuery: vi.fn(),
    draftsQuery: vi.fn(),
    createDraft: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }));
vi.mock("next/link", async () => {
  const { forwardRef } = await import("react");
  type LinkProps = ComponentPropsWithoutRef<typeof Link>;
  return {
    default: forwardRef<HTMLAnchorElement, LinkProps>(function TestLink(
      { href, onClick, onNavigate, children, ...props },
      ref,
    ) {
      return (
        <a
          {...props}
          ref={ref}
          href={typeof href === "string" ? href : (href.pathname ?? undefined)}
          onClick={(event) => {
            onClick?.(event);
            if (!event.defaultPrevented) {
              let prevented = false;
              onNavigate?.({
                preventDefault: () => {
                  prevented = true;
                },
              });
              if (!prevented) push(href);
            }
            event.preventDefault();
          }}
        >
          {children}
        </a>
      );
    }),
  };
});
vi.mock("../api/useDeleteRoute", () => ({
  useDeleteRoute: () => ({ deleteRoute: vi.fn() }),
}));
vi.mock("../api/useDraftRoutesQuery", () => ({
  useDraftRoutesQuery: draftsQuery,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace, refresh }),
}));
vi.mock("../api/useCreateRouteDraft", () => ({
  useCreateRouteDraft: () => ({ createDraft, isCreating: false }),
}));
vi.mock("~/frontend/features/googlemap/api/useGoogleMapDirectionQuery", () => ({
  useGoogleMapDirectionQuery: directionsQuery,
}));
vi.mock("~/frontend/features/user/api/useCurrentUserQuery", () => ({
  useCurrentUserQuery: () => ({ user: { pace: "5:00", weight: 60 } }),
}));
vi.mock("~/frontend/features/pace/components/PaceSelect", () => ({
  default: ({
    value,
    onChangeValue,
  }: {
    value: string;
    onChangeValue: (pace: "6:00") => void;
  }) => (
    <button type="button" onClick={() => onChangeValue("6:00")}>
      ペース {value}
    </button>
  ),
}));
vi.mock("~/frontend/features/auth/components/AuthUserMenu", async () => {
  const { useNavigationGuard } = await import(
    "~/frontend/providers/NavigationGuardProvider"
  );
  return {
    AuthUserMenu: function TestUserMenu() {
      const confirmNavigation = useNavigationGuard();
      return (
        <button
          onClick={() => {
            if (!confirmNavigation || confirmNavigation())
              push("/settings/profile");
          }}
        >
          プロフィールへ移動
        </button>
      );
    },
  };
});
vi.mock("~/frontend/features/googlemap/components/GoogleMapView", () => ({
  default: ({
    children,
    isLoading,
  }: {
    children: React.ReactNode;
    isLoading: boolean;
  }) => (
    <div aria-label="Google Map">
      {isLoading && <p role="status">経路を読み込み中</p>}
      {children}
    </div>
  ),
}));
vi.mock("~/frontend/features/googlemap/components/StreetView", async () => {
  const { useEffect, useRef } = await import("react");
  const { useGoogleMap } = await import(
    "~/frontend/features/googlemap/providers/GoogleMapProvider"
  );
  return {
    default: function MockStreetView({
      onPositionChanged,
    }: {
      onPositionChanged: (position: {
        toJSON: () => { lat: number; lng: number };
      }) => void;
    }) {
      const { setStreetViewUnavailable } = useGoogleMap();
      const onInitPosition = useRef(onPositionChanged);
      useEffect(() => {
        onInitPosition.current({ toJSON: () => ({ lat: 35, lng: 135 }) });
      }, []);
      return (
        <>
          <button onClick={() => setStreetViewUnavailable(true)}>
            非対応地点を選択
          </button>
          <button onClick={() => setStreetViewUnavailable(false)}>
            対応地点へ戻る
          </button>
          <button
            onClick={() =>
              onPositionChanged({ toJSON: () => ({ lat: 36, lng: 136 }) })
            }
          >
            Street Viewを次の地点へ
          </button>
        </>
      );
    },
  };
});
vi.mock("../components/RouteStreetViewMarker", () => ({
  RouteStreetViewMarker: () => <span data-testid="street-view-marker" />,
}));
vi.mock("../components/RoutePointMarker", () => ({
  default: ({ label, title }: { label: string; title: string }) => (
    <span role="img" aria-label={title}>
      {label}
    </span>
  ),
}));
vi.mock("~/frontend/features/googlemap/components/Polyline", () => ({
  default: ({ path }: { path: google.maps.LatLngLiteral[] }) => (
    <span data-path={JSON.stringify(path)}>経路線</span>
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  createDraft.mockResolvedValue({ id: 42 });
  draftsQuery.mockReturnValue({
    drafts: [],
    isLoading: false,
    error: null,
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
  directionsQuery.mockReturnValue({
    directions: null,
    isLoading: false,
    error: null,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const defaultCenter = { lat: 35, lng: 135 };
function openDesktopPanel() {
  if (!window.matchMedia("(max-width: 767px)").matches) {
    fireEvent.click(screen.getByRole("button", { name: "ルート情報を開く" }));
  }
}

describe("RouteCreateMap", () => {
  it("非対応地点では以前の選択地点の追加・削除をクリックでもEnterでも実行しない", async () => {
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    await user.click(screen.getByRole("button", { name: "非対応地点を選択" }));
    const add = screen.getByRole("button", { name: "地点を追加" });
    expect(add).toBeDisabled();
    await user.click(add);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 0 / 27");
    await user.click(screen.getByRole("button", { name: "対応地点へ戻る" }));
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    await user.click(screen.getByRole("button", { name: "非対応地点を選択" }));
    const remove = screen.getByRole("button", { name: "地点を削除" });
    expect(remove).toBeDisabled();
    await user.click(remove);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 1 / 27");
    await user.click(screen.getByRole("button", { name: "対応地点へ戻る" }));
    expect(screen.getByRole("button", { name: "地点を削除" })).toBeEnabled();
  });
  it("左上から一覧へ戻り、未保存なら許可した場合だけ遷移する", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    const back = screen.getByRole("link", { name: "ホームへ戻る" });
    expect(back).toHaveAttribute("href", "/");
    await user.click(back);
    expect(confirm).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/");
    push.mockClear();
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    back.focus();
    await user.keyboard("{Enter}");
    expect(confirm).toHaveBeenCalledWith(
      "未保存の変更があります。破棄して移動しますか？",
    );
    expect(push).not.toHaveBeenCalled();
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 1 / 27");
    confirm.mockReturnValue(true);
    await user.click(back);
    expect(push).toHaveBeenCalledWith("/");
  });

  it("保存を連打しても重複送信せず、保存中は編集と戻る操作を止める", async () => {
    let finish: (() => void) | undefined;
    createDraft.mockImplementation(
      () =>
        new Promise<{ id: number }>((resolve) => {
          finish = () => resolve({ id: 42 });
        }),
    );
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    await user.click(
      screen.getByRole("button", { name: "Street Viewを次の地点へ" }),
    );
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    const save = screen.getByRole("button", { name: "詳細入力へ" });
    act(() => {
      fireEvent.click(save);
      fireEvent.click(save);
    });
    expect(createDraft).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "地点を削除" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "ルート操作を開く" }),
    ).toBeDisabled();
    const back = screen.getByRole("link", { name: "ホームへ戻る" });
    expect(back).toHaveAttribute("aria-disabled", "true");
    expect(back).toHaveAttribute("tabindex", "-1");
    await user.click(back);
    expect(push).not.toHaveBeenCalled();
    await act(async () => {
      finish?.();
    });
    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: "ホームへ戻る" }),
      ).not.toHaveAttribute("aria-disabled"),
    );
  });

  it("保存失敗後も地点を保持し、同じ内容で再試行できる", async () => {
    createDraft
      .mockRejectedValueOnce(new Error("failed"))
      .mockResolvedValueOnce({ id: 42 });
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    await user.click(
      screen.getByRole("button", { name: "Street Viewを次の地点へ" }),
    );
    await user.click(screen.getByRole("button", { name: "地点を追加" }));

    const save = screen.getByRole("button", { name: "詳細入力へ" });
    await user.click(save);
    expect(errorToast).toHaveBeenCalledWith(
      expect.stringContaining("保存できませんでした"),
    );
    expect(save).toBeEnabled();

    await user.click(save);
    expect(createDraft).toHaveBeenCalledTimes(2);
    expect(createDraft).toHaveBeenNthCalledWith(2, {
      points: [defaultCenter, { lat: 36, lng: 136 }],
    });
  });

  it("空の作成画面から地点を追加し、経路を再計算して保存する", async () => {
    const user = userEvent.setup({ delay: null });
    const { rerender } = render(
      <RouteCreateMap defaultCenter={defaultCenter} />,
    );
    openDesktopPanel();
    expect(
      screen.getByRole("heading", { name: "ルートを作成" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("ホームへ戻る")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "作成途中のルート" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "ルート名" })).toBeNull();
    expect(screen.getByRole("button", { name: "詳細入力へ" })).toBeDisabled();
    expect(
      screen.getByText("保存するには2地点以上を登録してください。"),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "Street Viewで下見" }),
      ).queryByRole("button", { name: "地点を追加" }),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("street-view-marker")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 1 / 27");
    await user.click(
      screen.getByRole("button", { name: "Street Viewを次の地点へ" }),
    );
    expect(screen.getByTestId("street-view-marker")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    expect(
      screen.queryByText("保存するには2地点以上を登録してください。"),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(directionsQuery).toHaveBeenLastCalledWith(
      [defaultCenter, { lat: 36, lng: 136 }],
      { enabled: true },
    );
    directionsQuery.mockReturnValue({
      directions: {
        path: [defaultCenter, { lat: 36, lng: 136 }],
        distanceMeters: 5200,
      },
      isLoading: false,
      error: null,
    });
    rerender(<RouteCreateMap defaultCenter={defaultCenter} />);
    expect(screen.getByText("5.2")).toBeInTheDocument();
    expect(screen.getByText("予想時間")).toBeInTheDocument();
    expect(screen.getByText("消費カロリー")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "詳細入力へ" }));
    expect(createDraft).toHaveBeenCalledWith({
      points: [defaultCenter, { lat: 36, lng: 136 }],
    });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/routes/42/details");
    expect(refresh).toHaveBeenCalledOnce();
    // CI では入力〜保存まで通しで実行するため、デフォルト 5s では不足することがある
  }, 15_000);
  it("操作メニューに戻るとリセットを表示し、Enter操作で地点を追加しない", async () => {
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "ルート操作を開く" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("menuitem", { name: "ホームへ戻る" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("menuitem", { name: "リセット" })).toHaveAttribute(
      "data-disabled",
    );
    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 0 / 27");
  });

  it("下書き一覧は操作メニューからも開け、閉じると操作ボタンに戻る", async () => {
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    expect(draftsQuery).toHaveBeenLastCalledWith({ enabled: false });
    expect(draftsQuery).toHaveBeenCalledWith({ enabled: true });
    draftsQuery.mockReturnValue({
      drafts: [{ id: 12, title: "途中のルート" }],
      isLoading: false,
      error: null,
    });
    await user.click(screen.getByRole("button", { name: "ルート操作を開く" }));
    await user.click(screen.getByRole("menuitem", { name: "下書きから再開" }));
    const dialog = screen.getByRole("dialog", { name: "下書きから再開" });
    expect(draftsQuery).toHaveBeenLastCalledWith({ enabled: true });
    expect(
      within(dialog).getByRole("link", { name: "途中のルート" }),
    ).toHaveAttribute("href", "/routes/12/edit");
    expect(dialog).toContainElement(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "ルート操作を開く" }),
    ).toHaveFocus();
  });

  it("下書きを開くだけでは破棄せず、選択時に確認し、Enterで地点を追加しない", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    draftsQuery.mockReturnValue({
      drafts: [{ id: 12, title: "途中のルート" }],
      isLoading: false,
      error: null,
    });
    await user.click(screen.getByRole("button", { name: "ルート操作を開く" }));
    await user.click(screen.getByRole("menuitem", { name: "下書きから再開" }));
    expect(confirm).not.toHaveBeenCalled();
    const link = screen.getByRole("link", { name: "途中のルート" });
    link.focus();
    await user.keyboard("{Enter}");
    expect(confirm).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await user.click(link);
    expect(push).toHaveBeenCalledWith("/routes/12/edit");
    await user.keyboard("{Escape}");
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 1 / 27");
  });

  it("距離ボタンと閉じるボタンをEnterで操作しても地点を追加しない", async () => {
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    const trigger = screen.getByRole("button", { name: "ルート情報を開く" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("dialog", { name: "ルート情報" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 0 / 27");
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 0 / 27");
  });

  it("SPパネルは試算とペース変更だけを表示する", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query === "(max-width: 767px)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    openDesktopPanel();
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    const dialog = screen.getByRole("dialog", { name: "ルート情報" });
    expect(
      within(dialog).queryByRole("textbox", { name: "ルート名" }),
    ).toBeNull();
    expect(
      within(dialog).queryByRole("button", { name: "詳細入力へ" }),
    ).not.toBeInTheDocument();
    expect(within(dialog).getByText("ペース 5:00")).toBeInTheDocument();
    expect(within(dialog).queryByRole("list")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("link")).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText(
        "画面下部のボタンで地点を追加・削除できます。",
      ),
    ).not.toBeInTheDocument();
    expect(within(dialog).getAllByRole("heading")).toHaveLength(1);
  });

  it("利用上限に達したら登録地点を直線で結び、警告を地図上に表示する", async () => {
    const user = userEvent.setup({ delay: null });
    const { rerender } = render(
      <RouteCreateMap defaultCenter={defaultCenter} />,
    );
    openDesktopPanel();
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    await user.click(
      screen.getByRole("button", { name: "Street Viewを次の地点へ" }),
    );
    await user.click(screen.getByRole("button", { name: "地点を追加" }));

    const points = [defaultCenter, { lat: 36, lng: 136 }];
    directionsQuery.mockReturnValue({
      directions: null,
      isLoading: false,
      error: { data: { code: "TOO_MANY_REQUESTS" } },
    });
    rerender(<RouteCreateMap defaultCenter={defaultCenter} />);

    expect(screen.getByText("経路線")).toHaveAttribute(
      "data-path",
      JSON.stringify(points),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("直線で結んで表示");
    expect(errorToast).not.toHaveBeenCalled();
  });
  it("プロフィールへ移動するとき未変更なら確認せず、編集中は許可した場合だけ移動する", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    openDesktopPanel();
    await user.click(
      screen.getByRole("button", { name: "プロフィールへ移動" }),
    );
    expect(confirm).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/settings/profile");
    push.mockClear();
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    await user.click(
      screen.getByRole("button", { name: "プロフィールへ移動" }),
    );
    expect(confirm).toHaveBeenCalledWith(
      "未保存の変更があります。破棄して移動しますか？",
    );
    expect(push).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await user.click(
      screen.getByRole("button", { name: "プロフィールへ移動" }),
    );
    expect(push).toHaveBeenCalledWith("/settings/profile");
    confirm.mockRestore();
  });
});

describe("新規作成時の下書き案内", () => {
  it("下書きがあれば自動表示し、閉じると再表示せず編集できる", async () => {
    const user = userEvent.setup();
    draftsQuery.mockReturnValue({
      drafts: [{ id: 12, title: "途中のルート" }],
      isLoading: false,
      error: null,
    });
    const { rerender } = render(
      <RouteCreateMap defaultCenter={defaultCenter} />,
    );
    expect(
      screen.getByRole("dialog", { name: "下書きから再開" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "途中のルート" })).toHaveAttribute(
      "href",
      "/routes/12/edit",
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    rerender(<RouteCreateMap defaultCenter={defaultCenter} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "地点を追加" }));
    expect(
      screen.getByRole("status", { name: "ルートの地点数" }),
    ).toHaveTextContent("地点 1 / 27");
  });

  it("下書きがなければ地図をそのまま表示する", () => {
    render(<RouteCreateMap defaultCenter={defaultCenter} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "地点を追加" })).toBeEnabled();
  });
});
