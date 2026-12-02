import userEvent from "@testing-library/user-event";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GoogleMapProvider,
  useStreetViewState,
} from "~/frontend/features/googlemap/providers/GoogleMapProvider";
import { RouteStreetView } from "./RouteStreetView";

const { renderStreetView } = vi.hoisted(() => ({
  renderStreetView: vi.fn(),
}));
vi.mock("~/frontend/features/googlemap/components/StreetView", () => ({
  default: ({
    onPositionChanged,
    onPovChanged,
    options,
  }: {
    onPovChanged: (pov: google.maps.StreetViewPov) => void;
    options: google.maps.StreetViewPanoramaOptions;
    onPositionChanged: (position: {
      toJSON: () => google.maps.LatLngLiteral;
    }) => void;
  }) => {
    renderStreetView(options);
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

const start = { lat: 35, lng: 135 };

function StreetViewState() {
  const { position, pov } = useStreetViewState();
  return (
    <output data-testid="street-view-state">
      {JSON.stringify({ position, pov })}
    </output>
  );
}

afterEach(cleanup);

describe("RouteStreetView", () => {
  it("操作を制限したパノラマで、確定した位置を通知する", async () => {
    const user = userEvent.setup();
    const onPositionChange = vi.fn();
    render(
      <GoogleMapProvider>
        <RouteStreetView
          initialCenter={start}
          onReady={vi.fn()}
          onPositionChange={onPositionChange}
        />
        <StreetViewState />
      </GoogleMapProvider>,
    );
    expect(renderStreetView).toHaveBeenCalledWith(
      expect.objectContaining({
        position: start,
        fullscreenControl: false,
        addressControl: false,
      }),
    );
    await user.click(screen.getByRole("button", { name: "下見地点を変更" }));
    expect(onPositionChange).toHaveBeenCalledWith({ lat: 35.5, lng: 135.5 });
    expect(screen.getByTestId("street-view-state")).toHaveTextContent(
      JSON.stringify({
        position: { lat: 35.5, lng: 135.5 },
        pov: null,
      }),
    );
  });

  it("閉じると位置と向きを消す", async () => {
    const user = userEvent.setup();
    function Fixture({ showStreetView }: { showStreetView: boolean }) {
      return (
        <GoogleMapProvider>
          {showStreetView && (
            <RouteStreetView initialCenter={start} onReady={vi.fn()} />
          )}
          <StreetViewState />
        </GoogleMapProvider>
      );
    }
    const { rerender } = render(<Fixture showStreetView />);
    await user.click(screen.getByRole("button", { name: "下見地点を変更" }));
    await user.click(screen.getByRole("button", { name: "下見の向きを変更" }));
    rerender(<Fixture showStreetView={false} />);
    expect(screen.getByTestId("street-view-state")).toHaveTextContent(
      JSON.stringify({ position: null, pov: null }),
    );
  });
});
