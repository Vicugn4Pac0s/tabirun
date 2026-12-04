import type { MoveStreetViewResult } from "~/frontend/features/googlemap/hooks/useMoveStreetView";
import type { ComponentProps } from "react";
import userEvent from "@testing-library/user-event";
import {
  fireEvent,
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoutePreviewMap } from "./RoutePreviewMap";

const { errorToast } = vi.hoisted(() => ({ errorToast: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: errorToast, success: vi.fn() } }));

const { directionsQuery, moveStreetView } = vi.hoisted(() => ({
  directionsQuery: vi.fn(),
  moveStreetView:
    vi.fn<
      (point: google.maps.LatLngLiteral) => Promise<MoveStreetViewResult>
    >(),
}));
vi.mock("~/frontend/features/googlemap/api/useGoogleMapDirectionQuery", () => ({
  useGoogleMapDirectionQuery: directionsQuery,
}));
vi.mock("~/frontend/features/googlemap/hooks/useMoveStreetView", () => ({
  useMoveStreetView: () => moveStreetView,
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
vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => null,
}));
vi.mock("~/frontend/features/googlemap/components/GoogleMapView", () => ({
  default: ({
    children,
    isLoading,
    onClick,
  }: {
    children: React.ReactNode;
    isLoading: boolean;
    onClick?: (event: {
      latLng: { toJSON: () => google.maps.LatLngLiteral };
    }) => void;
  }) => (
    <div aria-label="Google Map">
      <button
        onClick={() =>
          onClick?.({ latLng: { toJSON: () => ({ lat: 36, lng: 136 }) } })
        }
      >
        地図を選択
      </button>
      {isLoading && <p role="status">経路を読み込み中</p>}
      {children}
    </div>
  ),
}));
vi.mock("~/frontend/features/googlemap/components/StreetView", () => ({
  default: ({ onInit }: { onInit?: () => void }) => (
    <div>
      パノラマ<button onClick={onInit}>下見を開始</button>
    </div>
  ),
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

const savedDirection = {
  directionSource: "routes_api",
  encodedPolyline: "saved-polyline",
  distanceMeters: 5200,
  duration: "1800s",
  directionCalculatedAt: new Date("2026-11-11T00:00:00Z"),
  directionPointsHash: "saved-hash",
  path: [
    { lat: 35, lng: 135 },
    { lat: 35.25, lng: 135.1 },
    { lat: 36, lng: 136 },
  ],
} satisfies NonNullable<
  ComponentProps<typeof RoutePreviewMap>["route"]["direction"]
>;
const route = {
  id: 1,
  title: "朝のルート",
  direction: savedDirection,
  directionErrorCode: null,
  points: [
    { lat: 35, lng: 135 },
    { lat: 35.5, lng: 135.5 },
    { lat: 36, lng: 136 },
  ],
} satisfies ComponentProps<typeof RoutePreviewMap>["route"];
const setMobileViewport = () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(max-width: 767px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
};
beforeEach(() => {
  vi.clearAllMocks();
  moveStreetView.mockResolvedValue("moved");
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function openDesktopPanel() {
  if (!window.matchMedia("(max-width: 767px)").matches) {
    fireEvent.click(screen.getByRole("button", { name: "ルート情報を開く" }));
  }
}

describe("RoutePreviewMap", () => {
  it("取得済みの経路距離をSPメニューボタンに表示する", () => {
    setMobileViewport();
    render(<RoutePreviewMap route={route} />);
    openDesktopPanel();
    expect(
      screen.getByRole("button", { name: "ルート情報を開く" }),
    ).toHaveTextContent("5.2 km");
  });

  it("取得済みの経路を表示し、再表示でも経路計算を呼ばない", () => {
    const { rerender } = render(<RoutePreviewMap route={route} />);
    openDesktopPanel();
    expect(screen.getByText("経路線")).toHaveAttribute(
      "data-path",
      JSON.stringify(savedDirection.path),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/計測中|経路を読み込み中/),
    ).not.toBeInTheDocument();
    rerender(<RoutePreviewMap route={{ ...route, title: "夜のルート" }} />);
    expect(directionsQuery).not.toHaveBeenCalled();
  });

  it("既存mapと共通の外枠と表示部品で、ルート情報・地図・Street Viewを表示する", () => {
    render(<RoutePreviewMap route={route} />);
    openDesktopPanel();
    const sidebar = screen.getByRole("complementary", { name: "ルート情報" });
    expect(
      screen.getByRole("heading", { name: "朝のルート" }),
    ).toBeInTheDocument();
    expect(within(sidebar).queryByRole("list")).not.toBeInTheDocument();
    expect(within(sidebar).queryByRole("link")).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByText("保存済みルート"),
    ).not.toBeInTheDocument();
    expect(within(sidebar).getAllByRole("heading")).toHaveLength(1);
    expect(
      within(sidebar).queryByRole("button", { name: "移動" }),
    ).not.toBeInTheDocument();
    expect(directionsQuery).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Google Map")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Street Viewで下見" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "ルート詳細に戻る" }),
    ).toHaveAttribute("href", "/routes/1");
    expect(screen.getByText("経路線")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "スタート" })).toHaveTextContent(
      "S",
    );
    expect(screen.getByRole("img", { name: "ゴール" })).toHaveTextContent("G");
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: /追加|保存|編集/ }),
    ).not.toBeInTheDocument();
  });

  it("周回コースではS/Gのマーカー1つだけを渡す", () => {
    render(
      <RoutePreviewMap
        route={{ ...route, points: [...route.points, route.points[0]!] }}
      />,
    );
    openDesktopPanel();
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(
      screen.getByRole("img", { name: "スタート／ゴール" }),
    ).toHaveTextContent("S/G");
  });

  it("モバイルではルート情報を開いて確認できる", async () => {
    setMobileViewport();
    const user = userEvent.setup();
    render(<RoutePreviewMap route={route} />);
    openDesktopPanel();
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    expect(
      within(screen.getByRole("dialog", { name: "ルート情報" })).getByRole(
        "heading",
        {
          name: "ルート情報",
        },
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("dialog", { name: "ルート情報" })).getByText(
        "5.2",
      ),
    ).toBeInTheDocument();
  });

  it("経路取得に失敗しても地図とStreet Viewを残し、警告を地図上に表示する", () => {
    render(
      <RoutePreviewMap
        route={{
          ...route,
          direction: null,
          directionErrorCode: "INTERNAL_SERVER_ERROR",
        }}
      />,
    );
    openDesktopPanel();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "スタート・ゴールのみ表示",
    );
    expect(screen.queryByText("経路線")).not.toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByText("距離を表示できません。")).toBeInTheDocument();
    expect(directionsQuery).not.toHaveBeenCalled();
    expect(
      screen.getByRole("region", { name: "Street Viewで下見" }),
    ).toBeInTheDocument();
  });

  it("利用上限時は経路線を描かずマーカーと警告を表示する", () => {
    render(
      <RoutePreviewMap
        route={{
          ...route,
          direction: {
            ...savedDirection,
            directionSource: "straight_line",
            encodedPolyline: null,
            distanceMeters: null,
            duration: null,
            path: route.points,
          },
        }}
      />,
    );
    openDesktopPanel();

    expect(screen.queryByText("経路線")).not.toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(2);
    expect(screen.getByRole("alert")).toHaveTextContent("地点マーカーのみ表示");
    expect(errorToast).not.toHaveBeenCalled();
    expect(screen.getByText("距離を表示できません。")).toBeInTheDocument();
    expect(directionsQuery).not.toHaveBeenCalled();
  });
  it("経路警告はbannerに残し、初回の下見失敗はtoastで通知しない", async () => {
    moveStreetView.mockResolvedValueOnce("unavailable");
    const user = userEvent.setup();
    const failedRoute = {
      ...route,
      direction: null,
      directionErrorCode: "INTERNAL_SERVER_ERROR" as const,
    };
    const { rerender } = render(<RoutePreviewMap route={failedRoute} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "スタート・ゴールのみ表示",
    );
    expect(errorToast).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "下見を開始" }));
    expect(moveStreetView).toHaveBeenLastCalledWith(route.points[0]);
    expect(errorToast).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "スタート・ゴールのみ表示",
    );
    rerender(<RoutePreviewMap route={{ ...failedRoute, title: "再描画" }} />);
    await user.click(screen.getByRole("button", { name: "地図を選択" }));
    expect(moveStreetView).toHaveBeenLastCalledWith({ lat: 36, lng: 136 });
    expect(errorToast).not.toHaveBeenCalled();
  });

  it.each(["not_ready", "moved"] as const)(
    "地図クリックの結果が%sなら非対応toastを出さない",
    async (result) => {
      moveStreetView.mockResolvedValueOnce(result);
      const user = userEvent.setup();
      render(<RoutePreviewMap route={route} />);
      await user.click(screen.getByRole("button", { name: "地図を選択" }));
      expect(moveStreetView).toHaveBeenCalledWith({ lat: 36, lng: 136 });
      expect(errorToast).not.toHaveBeenCalled();
    },
  );

  it("地図クリックでの下見失敗をtoastで通知する", async () => {
    moveStreetView.mockResolvedValueOnce("unavailable");
    const user = userEvent.setup();
    render(<RoutePreviewMap route={route} />);
    await user.click(screen.getByRole("button", { name: "地図を選択" }));
    expect(errorToast).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("この地点ではStreet Viewを表示できません"),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
