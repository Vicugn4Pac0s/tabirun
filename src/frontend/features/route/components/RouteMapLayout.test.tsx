import { useState } from "react";
import {
  act,
  fireEvent,
  cleanup,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";
import { RouteMapLayout } from "./RouteMapLayout";
import RouteMenuButton from "./RouteMenuButton";

vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => <button type="button">ユーザーメニュー</button>,
}));

function Fixture() {
  const [value, setValue] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  return (
    <RouteMapLayout
      mapContent={<div>地図とStreet View</div>}
      topLeftContent={
        <RouteMenuButton
          label="5.2 km"
          aria-label={`ルート情報を${panelOpen ? "閉じる" : "開く"}`}
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((value) => !value)}
        />
      }
      panelContent={
        <input
          aria-label="入力値"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      }
      panelOpen={panelOpen}
      onPanelOpenChange={setPanelOpen}
    />
  );
}

let mobile = false;
let onViewportChange: (() => void) | undefined;
beforeEach(() => {
  mobile = false;
  onViewportChange = undefined;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      get matches() {
        return mobile;
      },
      addEventListener: (_event: string, callback: () => void) => {
        onViewportChange = callback;
      },
      removeEventListener: vi.fn(),
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("RouteMapLayout", () => {
  it("閉じた状態で開始し、PCでは距離ボタンで開閉してフォーカスを戻す", async () => {
    const user = userEvent.setup();
    render(<Fixture />);
    const trigger = screen.getByRole("button", { name: "ルート情報を開く" });
    expect(trigger).toHaveTextContent("5.2 km");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    await user.click(trigger);
    const panel = screen.getByRole("complementary", { name: "ルート情報" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(
      within(panel).getByRole("button", { name: "ルート情報を閉じる" }),
    ).toHaveFocus();
    await user.click(trigger);
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("閉じても入力状態と地図を保持し、Escapeでも閉じる", async () => {
    const user = userEvent.setup();
    render(<Fixture />);
    const map = screen.getByText("地図とStreet View");
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    await user.type(
      screen.getByRole("textbox", { name: "入力値" }),
      "保持する値",
    );
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "ルート情報を開く" }),
    ).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    expect(screen.getByRole("textbox", { name: "入力値" })).toHaveValue(
      "保持する値",
    );
    expect(screen.getByText("地図とStreet View")).toBe(map);
  });

  it("スマホはモーダルとして開き、Escapeで閉じても編集状態を保持する", async () => {
    mobile = true;
    const user = userEvent.setup();
    render(<Fixture />);
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    const dialog = screen.getByRole("dialog", { name: "ルート情報" });
    fireEvent.change(within(dialog).getByRole("textbox"), {
      target: { value: "スマホの入力" },
    });
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "ルート情報を開く" }),
    ).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    expect(screen.getByRole("textbox")).toHaveValue("スマホの入力");
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "ルート情報を閉じる",
      }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("開いたままPCとスマホを往復しても入力・開閉状態・地図を維持する", async () => {
    const user = userEvent.setup();
    render(<Fixture />);
    const map = screen.getByText("地図とStreet View");
    await user.click(screen.getByRole("button", { name: "ルート情報を開く" }));
    await user.type(screen.getByRole("textbox"), "画面幅を変更");
    act(() => {
      mobile = true;
      onViewportChange?.();
    });
    expect(
      screen.getByRole("dialog", { name: "ルート情報" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("画面幅を変更");
    act(() => {
      mobile = false;
      onViewportChange?.();
    });
    expect(
      screen.getByRole("complementary", { name: "ルート情報" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toHaveValue("画面幅を変更");
    expect(screen.getByText("地図とStreet View")).toBe(map);
    await user.keyboard("{Escape}");
    expect(
      screen.getByRole("button", { name: "ルート情報を開く" }),
    ).toHaveFocus();
  });

  it("上部UIと警告を地図側に表示する", () => {
    render(
      <RouteMapLayout
        mapContent={<div>地図</div>}
        streetViewContent={<div>下見</div>}
        topLeftContent={<button>距離</button>}
        topRightContent={<button>上部操作</button>}
        warningContent={<WarningBanner>経路取得の警告</WarningBanner>}
        panelContent={null}
        panelOpen={false}
        onPanelOpenChange={() => undefined}
      />,
    );
    const mapRegion = screen.getByRole("region", { name: "ルートの地図" });
    expect(mapRegion).toHaveClass("h-full");
    expect(mapRegion).not.toHaveClass("h-screen");
    expect(
      within(mapRegion).getByRole("button", { name: "距離" }),
    ).toBeInTheDocument();
    expect(
      within(mapRegion).getByRole("button", { name: "上部操作" }),
    ).toBeInTheDocument();
    expect(within(mapRegion).getByRole("alert")).toHaveTextContent(
      "経路取得の警告",
    );
    expect(
      within(
        screen.getByRole("region", { name: "Street Viewで下見" }),
      ).queryByRole("button", { name: "距離" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "地点を追加" }),
    ).not.toBeInTheDocument();
  });

  it("下見の有無で地図の分割と操作の置き場を切り替える", () => {
    const { rerender } = render(
      <RouteMapLayout
        mapContent={<div data-testid="map">地図</div>}
        topLeftContent={<button>地図上の操作</button>}
        panelContent={null}
        panelOpen={false}
        onPanelOpenChange={() => undefined}
      />,
    );
    expect(
      screen.queryByRole("region", { name: "Street Viewで下見" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("map").closest("[data-street-view]"),
    ).toHaveAttribute("data-street-view", "hidden");
    rerender(
      <RouteMapLayout
        mapContent={<div data-testid="map">地図</div>}
        streetViewContent={<div>下見</div>}
        topLeftContent={<button>地図上の操作</button>}
        panelContent={null}
        panelOpen={false}
        onPanelOpenChange={() => undefined}
      />,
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
    expect(
      screen.getByTestId("map").closest("[data-street-view]"),
    ).toHaveAttribute("data-street-view", "visible");
  });

  it("地点選択の前から、渡された下部UIを表示して操作できる", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(
      <RouteMapLayout
        mapContent={<div>地図</div>}
        streetViewContent={<div>下見</div>}
        bottomContent={<button onClick={onSave}>詳細入力へ</button>}
        panelContent={null}
        panelOpen={false}
        onPanelOpenChange={() => undefined}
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
        <RouteMapLayout
          mapContent={<div>地図</div>}
          topRightContent={<button>操作</button>}
          panelContent={null}
          panelOpen={false}
          onPanelOpenChange={() => undefined}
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
