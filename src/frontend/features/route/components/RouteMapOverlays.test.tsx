import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RouteMapLayout } from "./RouteMapLayout";
import { WarningBanner } from "~/frontend/components/app-ui/WarningBanner";

vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => null,
}));
vi.mock("~/frontend/hooks/shared/useIsMobile", () => ({
  useIsMobile: () => false,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("RouteMapLayout 操作領域", () => {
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
    expect(screen.getByRole("button", { name: "距離" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "上部操作" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("経路取得の警告");
    expect(
      screen.queryByRole("button", { name: "地点を追加" }),
    ).not.toBeInTheDocument();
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
