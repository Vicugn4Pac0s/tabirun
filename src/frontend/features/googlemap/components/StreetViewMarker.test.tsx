import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import type AdvancedMarker from "./AdvancedMarker";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StreetViewMarker } from "./StreetViewMarker";

const { renderMarker } = vi.hoisted(() => ({
  renderMarker: vi.fn((props: ComponentProps<typeof AdvancedMarker>) => (
    <div data-testid="marker">{props.children}</div>
  )),
}));
vi.mock("./AdvancedMarker", () => ({ default: renderMarker }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

// Google Mapsの呼び出しはAdvancedMarker側のテストに任せ、ここでは参照だけを渡す。
const map = {} as google.maps.Map;
const position = { lat: 35, lng: 135 };

describe("StreetViewMarker", () => {
  it("必要な値が揃うまで描画せず、揃うとマーカーを作る", () => {
    const { rerender } = render(
      <StreetViewMarker map={null} position={position} heading={0} />,
    );
    expect(renderMarker).not.toHaveBeenCalled();
    rerender(<StreetViewMarker map={map} position={null} heading={0} />);
    expect(renderMarker).not.toHaveBeenCalled();
    rerender(<StreetViewMarker map={map} position={position} heading={null} />);
    expect(renderMarker).not.toHaveBeenCalled();
    rerender(<StreetViewMarker map={map} position={position} heading={0} />);
    expect(renderMarker.mock.lastCall?.[0]).toMatchObject({
      position,
      zIndex: 1,
    });
  });

  it("同じDOMを維持し、位置と向きの更新を反映する", () => {
    const { rerender } = render(
      <StreetViewMarker map={map} position={position} heading={0} />,
    );
    const content = screen.getByTestId("marker").firstElementChild;
    const arrow = content?.querySelectorAll("div")[1];
    if (!arrow) throw new Error("矢印が生成されていません");
    expect(arrow.style.left).toBe("10px");
    expect(arrow.style.top).toBe("-6px");
    expect(arrow.style.transform).toBe("translate(-50%, -50%) rotate(0deg)");
    const nextPosition = { lat: 36, lng: 136 };
    rerender(
      <StreetViewMarker map={map} position={nextPosition} heading={90} />,
    );
    expect(screen.getByTestId("marker").firstElementChild).toBe(content);
    expect(renderMarker.mock.lastCall?.[0].position).toEqual(nextPosition);
    expect(arrow.style.left).toBe("26px");
    expect(parseFloat(arrow.style.top)).toBeCloseTo(10);
    expect(arrow.style.transform).toBe("translate(-50%, -50%) rotate(90deg)");
  });
  it("指定した色を点と矢印に反映する", () => {
    render(
      <StreetViewMarker
        map={map}
        position={position}
        heading={0}
        color="#123456"
      />,
    );
    const content = screen.getByTestId("marker");
    const dot = content.querySelector(".rounded-full");
    const arrow = content.querySelector(".border-x-transparent");
    expect(dot).toHaveStyle({
      backgroundColor: "#123456",
      boxShadow: "0 0 5px #123456",
    });
    expect(arrow).toHaveStyle({ borderBottomColor: "#123456" });
  });
  it("サイズに合わせて点・矢印・間隔を拡大し、縁取りと説明を渡す", () => {
    render(
      <StreetViewMarker
        map={map}
        position={position}
        heading={90}
        size={40}
        borderColor="#abcdef"
        title="現在位置"
      />,
    );
    expect(renderMarker.mock.lastCall?.[0].title).toBe("現在位置");
    const content = screen.getByTestId("marker");
    const dot = content.querySelector(".rounded-full");
    const arrow = content.querySelector(".border-x-transparent");
    expect(content.firstElementChild).toHaveStyle({
      width: "40px",
      height: "40px",
      top: "20px",
    });
    expect(dot).toHaveStyle({ borderWidth: "4px", borderColor: "#abcdef" });
    expect(arrow).toHaveStyle({
      borderLeftWidth: "12px",
      borderRightWidth: "12px",
      borderBottomWidth: "20px",
      left: "52px",
    });
  });

  it.each([0, -1, NaN, Infinity])(
    "無効なサイズ（%s）では描画しない",
    (size) => {
      render(
        <StreetViewMarker
          map={map}
          position={position}
          heading={0}
          size={size}
        />,
      );
      expect(renderMarker).not.toHaveBeenCalled();
    },
  );
});
