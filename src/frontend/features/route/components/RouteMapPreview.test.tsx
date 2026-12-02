import userEvent from "@testing-library/user-event";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleMapProvider } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { RouteMapCanvas } from "./RouteMapCanvas";
import { RouteStreetView } from "./RouteStreetView";
import { RouteMapLayout } from "./RouteMapLayout";
import { useRouteStreetView } from "../hooks/useRouteStreetView";
import type { ComponentProps, ReactNode } from "react";
import type { RouteMapMarker } from "../types";

vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => null,
}));
vi.mock("~/frontend/hooks/shared/useIsMobile", () => ({
  useIsMobile: () => false,
}));
function PreviewFixture({
  showStreetView = false,
  onSelectedPointChange,
  children,
  ...props
}: ComponentProps<typeof RouteMapCanvas> & {
  showStreetView?: boolean;
  onSelectedPointChange?: (point: google.maps.LatLngLiteral) => void;
  children?: ReactNode;
}) {
  const {
    streetViewMarker,
    moveToPoint,
    handlePositionChange,
    handlePovChange,
  } = useRouteStreetView(onSelectedPointChange);
  return (
    <RouteMapLayout
      mapContent={
        <RouteMapCanvas
          {...props}
          streetViewMarker={showStreetView ? streetViewMarker : undefined}
          onPointClick={
            showStreetView
              ? (point) => {
                  void moveToPoint(point);
                }
              : undefined
          }
        />
      }
      streetViewContent={
        showStreetView ? (
          <RouteStreetView
            initialCenter={props.initialCenter}
            onReady={() => {
              void moveToPoint(props.initialCenter);
            }}
            onPositionChange={handlePositionChange}
            onPovChange={handlePovChange}
          />
        ) : undefined
      }
      topLeftContent={children}
      panelContent={null}
      panelOpen={false}
      onPanelOpenChange={() => undefined}
    />
  );
}

const { moveStreetView, focusMapOnRoute, renderStreetView } = vi.hoisted(
  () => ({
    moveStreetView: vi.fn(),
    renderStreetView: vi.fn(),
    focusMapOnRoute: vi.fn(),
  }),
);
vi.mock("~/frontend/features/googlemap/hooks/useMoveStreetView", () => ({
  useMoveStreetView: () => moveStreetView,
}));
vi.mock("~/frontend/features/googlemap/hooks/useFocusMapOnRoute", () => ({
  useFocusMapOnRoute: () => ({ focusMapOnRoute }),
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
    <div>
      <div
        data-testid="map"
        onClick={() =>
          onClick?.({ latLng: { toJSON: () => ({ lat: 35, lng: 135 }) } })
        }
      />
      {isLoading && <p role="status">読み込み中</p>}
      {children}
    </div>
  ),
}));
vi.mock("~/frontend/features/googlemap/components/StreetView", () => ({
  default: ({
    onPositionChanged,
    options,
  }: {
    options: google.maps.StreetViewPanoramaOptions;
    onPositionChanged: (position: {
      toJSON: () => google.maps.LatLngLiteral;
    }) => void;
  }) => {
    renderStreetView(options);
    return (
      <button
        onClick={() =>
          onPositionChanged({ toJSON: () => ({ lat: 35.5, lng: 135.5 }) })
        }
      >
        下見地点を変更
      </button>
    );
  },
}));
vi.mock("./RoutePointMarker", () => ({
  default: ({
    label,
    title,
    onClick,
  }: {
    label: string;
    title: string;
    onClick?: () => void;
  }) => (
    <button aria-label={title} onClick={onClick}>
      {label}
    </button>
  ),
}));
vi.mock("~/frontend/features/googlemap/components/Polyline", () => ({
  default: ({ path }: { path: google.maps.LatLngLiteral[] }) => (
    <span aria-label="描画する経路">{JSON.stringify(path)}</span>
  ),
}));

const start = { lat: 35, lng: 135 };
const goal = { lat: 36, lng: 136 };
const savedPath = [start, { lat: 35.5, lng: 135.4 }, goal];
const markers: RouteMapMarker[] = [
  { id: "start", position: start, label: "S", title: "スタート" },
  { id: "goal", position: goal, label: "G", title: "ゴール" },
];

beforeEach(() => {
  vi.clearAllMocks();
  focusMapOnRoute.mockReturnValue(true);
});
afterEach(cleanup);

describe("ルート地図と下見の連動", () => {
  it("Street Viewなしの地図は親の高さに収まり、経路全体を表示する", () => {
    render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={savedPath}
          markers={markers}
          fitToRoute
        />
      </GoogleMapProvider>,
    );
    const mapRegion = screen.getByRole("region", { name: "ルートの地図" });
    expect(mapRegion).toHaveClass("h-full");
    expect(mapRegion).not.toHaveClass("h-screen");
    expect(renderStreetView).not.toHaveBeenCalled();
    expect(focusMapOnRoute).toHaveBeenCalledWith(savedPath);
  });

  it("取得処理や認証Providerなしで、渡された経路とマーカーだけを表示する", () => {
    render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={savedPath}
          markers={markers}
        />
      </GoogleMapProvider>,
    );
    expect(screen.getByLabelText("描画する経路")).toHaveTextContent(
      JSON.stringify(savedPath),
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "スタート" })).toHaveTextContent(
      "S",
    );
    expect(screen.getByRole("button", { name: "ゴール" })).toHaveTextContent(
      "G",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "ルートの地図" })).toHaveClass(
      "h-full",
    );
  });

  it("渡されたUIは地図領域にだけ重ね、Street Viewには置かない", () => {
    render(
      <GoogleMapProvider>
        <PreviewFixture
          showStreetView
          initialCenter={start}
          path={null}
          markers={markers}
        >
          <button>地図上の操作</button>
        </PreviewFixture>
      </GoogleMapProvider>,
    );
    expect(
      within(screen.getByRole("region", { name: "ルートの地図" })).getByRole(
        "button",
        { name: "地図上の操作" },
      ),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "Street Viewで下見" }),
      ).queryByRole("button", { name: "地図上の操作" }),
    ).not.toBeInTheDocument();
  });

  it("マーカーの既定操作は下見位置の移動で、指定した操作にも差し替えられる", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <GoogleMapProvider>
        <PreviewFixture
          showStreetView
          initialCenter={start}
          path={null}
          markers={[markers[0]!, { ...markers[1]!, onClick }]}
        />
      </GoogleMapProvider>,
    );
    await user.click(screen.getByRole("button", { name: "スタート" }));
    expect(moveStreetView).toHaveBeenCalledWith(start);
    await user.click(screen.getByRole("button", { name: "ゴール" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(moveStreetView).toHaveBeenCalledTimes(1);
  });

  it("省略時はStreet Viewを初期化せず、地図やマーカーを押しても下見を開始しない", async () => {
    const user = userEvent.setup();
    const onSelectedPointChange = vi.fn();
    render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={savedPath}
          markers={markers}
          onSelectedPointChange={onSelectedPointChange}
        />
      </GoogleMapProvider>,
    );
    expect(renderStreetView).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("region", { name: "Street Viewで下見" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByTestId("map"));
    await user.click(screen.getByRole("button", { name: "スタート" }));
    expect(moveStreetView).not.toHaveBeenCalled();
    expect(onSelectedPointChange).not.toHaveBeenCalled();
  });

  it("Street Viewで確定した表示位置を選択地点として通知する", async () => {
    const user = userEvent.setup();
    const onSelectedPointChange = vi.fn();
    render(
      <GoogleMapProvider>
        <PreviewFixture
          showStreetView
          initialCenter={start}
          path={null}
          markers={markers}
          onSelectedPointChange={onSelectedPointChange}
        />
      </GoogleMapProvider>,
    );
    await user.click(screen.getByRole("button", { name: "下見地点を変更" }));
    expect(onSelectedPointChange).toHaveBeenCalledWith({
      lat: 35.5,
      lng: 135.5,
    });
  });

  it("Street Viewが無効でも、画面側で指定したマーカー操作は維持する", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={null}
          markers={[{ ...markers[0]!, onClick }]}
          showStreetView={false}
        />
      </GoogleMapProvider>,
    );
    await user.click(screen.getByRole("button", { name: "スタート" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(moveStreetView).not.toHaveBeenCalled();
  });

  it("表示中に無効化した場合も、パネルを外して連動操作を止める", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={savedPath}
          markers={markers}
          showStreetView
        />
      </GoogleMapProvider>,
    );
    expect(renderStreetView).toHaveBeenCalledWith(
      expect.objectContaining({ fullscreenControl: false }),
    );
    expect(
      screen.getByRole("region", { name: "Street Viewで下見" }),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("map").closest("[data-street-view]"),
    ).toHaveAttribute("data-street-view", "visible");
    await user.click(screen.getByTestId("map"));
    expect(moveStreetView).toHaveBeenCalledWith(start);
    moveStreetView.mockClear();
    rerender(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={savedPath}
          markers={markers}
          showStreetView={false}
        />
      </GoogleMapProvider>,
    );
    expect(
      screen.queryByRole("region", { name: "Street Viewで下見" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("map").closest("[data-street-view]"),
    ).toHaveAttribute("data-street-view", "hidden");
    await user.click(screen.getByTestId("map"));
    await user.click(screen.getByRole("button", { name: "スタート" }));
    expect(moveStreetView).not.toHaveBeenCalled();
  });

  it("経路データが揃ってから、マーカーの位置でなく経路全体を表示範囲に使う", () => {
    const { rerender } = render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={null}
          markers={markers}
          isLoading
          fitToRoute
        />
      </GoogleMapProvider>,
    );
    expect(focusMapOnRoute).not.toHaveBeenCalled();
    rerender(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={savedPath}
          markers={markers}
          fitToRoute
        />
      </GoogleMapProvider>,
    );
    expect(focusMapOnRoute).toHaveBeenCalledWith(savedPath);
    rerender(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={[goal, start]}
          markers={markers}
          fitToRoute
        />
      </GoogleMapProvider>,
    );
    expect(focusMapOnRoute).toHaveBeenCalledTimes(1);
  });

  it("Street Viewの描画データがなくても、地図と地点のクリック座標を通知する", async () => {
    const onPointClick = vi.fn();
    const user = userEvent.setup();
    render(
      <GoogleMapProvider>
        <RouteMapCanvas
          initialCenter={start}
          path={null}
          markers={markers}
          onPointClick={onPointClick}
        />
      </GoogleMapProvider>,
    );
    await user.click(screen.getByTestId("map"));
    await user.click(screen.getByRole("button", { name: "ゴール" }));
    expect(onPointClick.mock.calls).toEqual([[start], [goal]]);
    expect(moveStreetView).not.toHaveBeenCalled();
    expect(renderStreetView).not.toHaveBeenCalled();
  });

  it("下見位置の移動に失敗しても地図を残し、表示不可の案内を出す", async () => {
    moveStreetView.mockRejectedValueOnce(new Error("unavailable"));
    const user = userEvent.setup();
    render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={null}
          markers={markers}
          showStreetView
        />
      </GoogleMapProvider>,
    );
    await user.click(screen.getByTestId("map"));
    expect(
      await screen.findByText("この地点ではStreet Viewを表示できません"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "ルートの地図" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "スタート" }),
    ).toBeInTheDocument();
  });

  it("読み込み中はマーカーを表示しない", () => {
    render(
      <GoogleMapProvider>
        <PreviewFixture
          initialCenter={start}
          path={null}
          markers={markers}
          isLoading
        />
      </GoogleMapProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("読み込み中");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
