import userEvent from "@testing-library/user-event";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GoogleMapProvider,
  useGoogleMap,
  useStreetViewState,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { RouteMapCanvas } from "./RouteMapCanvas";
import { RouteStreetView } from "./RouteStreetView";
import { RouteStreetViewMarker } from "./RouteStreetViewMarker";

const { renderGoogleMap, renderStreetView } = vi.hoisted(() => ({
  renderGoogleMap: vi.fn(),
  renderStreetView: vi.fn(),
}));
vi.mock("~/frontend/features/googlemap/components/GoogleMapView", () => ({
  default: ({ children }: { children: React.ReactNode }) => {
    renderGoogleMap();
    return (
      <div>
        <div data-testid="map" />
        {children}
      </div>
    );
  },
}));
vi.mock("~/frontend/features/googlemap/components/StreetView", () => ({
  default: ({
    onPositionChanged,
    onPovChanged,
  }: {
    onPovChanged: (pov: google.maps.StreetViewPov) => void;
    onPositionChanged: (position: {
      toJSON: () => google.maps.LatLngLiteral;
    }) => void;
  }) => {
    renderStreetView();
    return (
      <>
        <button onClick={() => onPovChanged({ heading: 90, pitch: 0 })}>
          下見の向きを変更
        </button>
        <button
          onClick={() =>
            onPositionChanged({ toJSON: () => ({ lat: 35.5, lng: 135.5 }) })
          }
        >
          下見地点を変更
        </button>
      </>
    );
  },
}));
vi.mock("~/frontend/features/googlemap/components/StreetViewMarker", () => ({
  StreetViewMarker: ({
    position,
    heading,
  }: {
    position: google.maps.LatLngLiteral | null;
    heading: number | null;
  }) => {
    if (!position || heading === null) return null;
    return (
      <span data-testid="street-view-marker">
        {JSON.stringify({ position, heading })}
      </span>
    );
  },
}));
vi.mock("~/frontend/features/googlemap/components/Polyline", () => ({
  default: () => null,
}));
vi.mock("./RoutePointMarker", () => ({
  default: () => null,
}));

const start = { lat: 35, lng: 135 };
const shown = {
  position: { lat: 35.5, lng: 135.5 },
  heading: 90,
};

function UnavailableControl() {
  const { setStreetViewUnavailable } = useGoogleMap();
  const { position, pov } = useStreetViewState();
  return (
    <>
      <button onClick={() => setStreetViewUnavailable(true)}>
        利用不可にする
      </button>
      <output data-testid="street-view-state">
        {JSON.stringify({ position, pov })}
      </output>
    </>
  );
}

function MarkerFixture({ showStreetView }: { showStreetView: boolean }) {
  return (
    <GoogleMapProvider>
      <RouteMapCanvas initialCenter={start} path={null} markers={[]}>
        <RouteStreetViewMarker />
      </RouteMapCanvas>
      {showStreetView && (
        <RouteStreetView initialCenter={start} onReady={vi.fn()} />
      )}
      <UnavailableControl />
    </GoogleMapProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("RouteStreetViewMarker", () => {
  it("位置と向きが揃ったときだけ地図へ反映し、利用不可や下見終了では隠す", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MarkerFixture showStreetView />);
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "下見地点を変更" }));
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "下見の向きを変更" }));
    expect(screen.getByTestId("map").parentElement).toContainElement(
      screen.getByTestId("street-view-marker"),
    );
    expect(screen.getByTestId("street-view-marker")).toHaveTextContent(
      JSON.stringify(shown),
    );
    await user.click(screen.getByRole("button", { name: "利用不可にする" }));
    expect(
      screen.queryByText(/この地点ではStreet Viewを表示できません/),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
    rerender(<MarkerFixture showStreetView={false} />);
    expect(screen.getByTestId("street-view-state")).toHaveTextContent(
      JSON.stringify({ position: null, pov: null }),
    );
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
    rerender(<MarkerFixture showStreetView />);
    expect(screen.queryByTestId("street-view-marker")).not.toBeInTheDocument();
  });

  it("位置と向きの変更では地図とパノラマを再描画しない", async () => {
    const user = userEvent.setup();
    render(<MarkerFixture showStreetView />);
    const counts = {
      map: renderGoogleMap.mock.calls.length,
      panorama: renderStreetView.mock.calls.length,
    };
    await user.click(screen.getByRole("button", { name: "下見地点を変更" }));
    await user.click(screen.getByRole("button", { name: "下見の向きを変更" }));
    expect(screen.getByTestId("street-view-marker")).toHaveTextContent(
      JSON.stringify(shown),
    );
    expect(renderGoogleMap).toHaveBeenCalledTimes(counts.map);
    expect(renderStreetView).toHaveBeenCalledTimes(counts.panorama);
  });
});
