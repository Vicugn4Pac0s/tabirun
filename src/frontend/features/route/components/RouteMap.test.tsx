import type { ComponentProps } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RouteMap } from "./RouteMap";
import type RouteMapView from "./RouteMapView";

vi.mock("./RouteMapView", () => ({
  default: ({
    markers,
    onSelectedPointChange,
    children,
  }: ComponentProps<typeof RouteMapView>) => (
    <div>
      {markers.map((marker) => (
        <span key={marker.id} role="img" aria-label={marker.title}>
          {marker.label}
        </span>
      ))}
      <button onClick={() => onSelectedPointChange?.({ lat: 35, lng: 135 })}>
        下見位置を選択
      </button>
      {children}
    </div>
  ),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const initialCenter = { lat: 35, lng: 135 };
const markers = [
  {
    id: "display",
    position: initialCenter,
    label: "表示用",
    title: "描画マーカー",
  },
];

describe("RouteMap", () => {
  it("マーカー・上部UI・警告を表示し、選択地点を呼出側へ通知する", async () => {
    const user = userEvent.setup();
    const onSelectedPointChange = vi.fn();
    render(
      <RouteMap
        initialCenter={initialCenter}
        path={null}
        markers={markers}
        topLeftContent={<button>距離</button>}
        topRightContent={<button>上部操作</button>}
        warning="経路取得の警告"
        onSelectedPointChange={onSelectedPointChange}
      />,
    );
    expect(
      screen.getByRole("img", { name: "描画マーカー" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "距離" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "上部操作" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("経路取得の警告");
    await user.click(screen.getByRole("button", { name: "下見位置を選択" }));
    expect(onSelectedPointChange).toHaveBeenCalledExactlyOnceWith(
      initialCenter,
    );
    expect(
      screen.queryByRole("button", { name: "地点を追加" }),
    ).not.toBeInTheDocument();
  });

  it("地点選択の前から、渡された下部UIを表示して操作できる", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteMap
        initialCenter={initialCenter}
        path={null}
        markers={markers}
        bottomContent={<button onClick={onSave}>詳細入力へ</button>}
      />,
    );
    await user.click(screen.getByRole("button", { name: "詳細入力へ" }));
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("上部UIのEnterを地図操作へ伝播させない", () => {
    const onKeyDown = vi.fn();
    window.addEventListener("keydown", onKeyDown);
    try {
      render(
        <RouteMap
          initialCenter={initialCenter}
          path={null}
          markers={markers}
          topRightContent={<button>操作</button>}
        />,
      );
      fireEvent.keyDown(screen.getByRole("button", { name: "操作" }), {
        key: "Enter",
      });
      expect(onKeyDown).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener("keydown", onKeyDown);
    }
  });
});
