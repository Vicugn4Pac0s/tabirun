import userEvent from "@testing-library/user-event";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GoogleMapProvider } from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import type { RouteMapMarker } from "../types";
import { RouteMapCanvas } from "./RouteMapCanvas";

const { focusMapOnRoute, renderStreetView } = vi.hoisted(() => ({
  focusMapOnRoute: vi.fn(),
  renderStreetView: vi.fn(),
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
  default: () => {
    renderStreetView();
    return null;
  },
}));
vi.mock("./RouteStreetViewMarker", () => ({
  RouteStreetViewMarker: () => <span data-testid="street-view-marker" />,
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

describe("RouteMapCanvas", () => {
  it("渡された経路とマーカーだけを表示し、親の高さに収まる", () => {
    const { container } = render(
      <GoogleMapProvider>
        <RouteMapCanvas
          initialCenter={start}
          path={savedPath}
          markers={markers}
        />
      </GoogleMapProvider>,
    );
    expect(container.firstElementChild).toHaveClass("h-full");
    expect(container.firstElementChild).not.toHaveClass("h-screen");
    expect(screen.getByLabelText("描画する経路")).toHaveTextContent(
      JSON.stringify(savedPath),
    );
    expect(screen.getByRole("button", { name: "スタート" })).toHaveTextContent(
      "S",
    );
    expect(screen.getByRole("button", { name: "ゴール" })).toHaveTextContent(
      "G",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(renderStreetView).not.toHaveBeenCalled();
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
  });

  it("読み込み中はマーカーを表示しない", () => {
    render(
      <GoogleMapProvider>
        <RouteMapCanvas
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

  it("経路データが揃ってから、マーカーの位置でなく経路全体を一度だけ表示範囲にする", () => {
    const { rerender } = render(
      <GoogleMapProvider>
        <RouteMapCanvas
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
        <RouteMapCanvas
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
        <RouteMapCanvas
          initialCenter={start}
          path={[goal, start]}
          markers={markers}
          fitToRoute
        />
      </GoogleMapProvider>,
    );
    expect(focusMapOnRoute).toHaveBeenCalledTimes(1);
  });

  it("マーカー操作が指定されていればそれを使い、なければクリック座標を通知する", async () => {
    const user = userEvent.setup();
    const onPointClick = vi.fn();
    const onMarkerClick = vi.fn();
    render(
      <GoogleMapProvider>
        <RouteMapCanvas
          initialCenter={start}
          path={null}
          markers={[
            { id: "start", position: start, label: "S", title: "スタート" },
            {
              id: "goal",
              position: goal,
              label: "G",
              title: "ゴール",
              onClick: onMarkerClick,
            },
          ]}
          onPointClick={onPointClick}
        />
      </GoogleMapProvider>,
    );
    await user.click(screen.getByTestId("map"));
    await user.click(screen.getByRole("button", { name: "スタート" }));
    await user.click(screen.getByRole("button", { name: "ゴール" }));
    expect(onPointClick.mock.calls).toEqual([[start], [start]]);
    expect(onMarkerClick).toHaveBeenCalledOnce();
    expect(renderStreetView).not.toHaveBeenCalled();
  });
});
