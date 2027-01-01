import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { RouteDetailEdit } from "./RouteDetailEdit";

const { updateDetails, completeRoute, push, refresh } = vi.hoisted(() => ({
  updateDetails: vi.fn(),
  completeRoute: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("../api/useUpdateRouteDetails", () => ({
  useUpdateRouteDetails: () => ({ updateDetails, isUpdating: false }),
}));
vi.mock("../api/useCompleteRoute", () => ({
  useCompleteRoute: () => ({ completeRoute, isCompleting: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../components/RouteImageEditor", () => ({
  RouteImageEditor: ({ disabled }: { disabled: boolean }) => (
    <button type="button" disabled={disabled}>
      画像を編集
    </button>
  ),
}));

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("RouteDetailEditの戻りリンク", () => {
  it("下書きはホームへのリンクだけを表示する", () => {
    render(
      <RouteDetailEdit
        route={{
          id: 42,
          images: [],
          maxImagesPerRoute: 10,
          title: "下書き",
          status: "draft",
          direction: null,
          directionErrorCode: null,
        }}
      />,
    );
    expect(screen.getByRole("link", { name: "ホームへ戻る" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "ルート名" }),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "ルート名" })).toHaveValue(
      "下書き",
    );
    expect(screen.queryByRole("link", { name: "ルート詳細に戻る" })).toBeNull();
    expect(screen.queryByRole("link", { name: "ルート作成に戻る" })).toBeNull();
  });

  it("完了済みは閲覧ページへのリンクだけを表示する", () => {
    render(
      <RouteDetailEdit
        route={{
          id: 42,
          images: [],
          maxImagesPerRoute: 10,
          title: "完了済み",
          status: "completed",
          direction: null,
          directionErrorCode: null,
        }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "ルート詳細に戻る" }),
    ).toHaveAttribute("href", "/routes/42");
    expect(screen.queryByRole("link", { name: "ホームへ戻る" })).toBeNull();
  });
  it.each([
    {
      direction: {
        directionSource: "straight_line" as const,
        encodedPolyline: null,
        distanceMeters: null,
        duration: null,
        directionCalculatedAt: new Date(),
        directionPointsHash: "hash",
        path: [],
      },
      directionErrorCode: null,
    },
    { direction: null, directionErrorCode: "INTERNAL_SERVER_ERROR" as const },
  ])(
    "経路を表示できない警告は地図やマーカーの表示に言及しない（%j）",
    ({ direction, directionErrorCode }) => {
      render(
        <RouteDetailEdit
          route={{
            id: 42,
            images: [],
            maxImagesPerRoute: 10,
            title: "ルート",
            status: "completed",
            direction,
            directionErrorCode,
          }}
        />,
      );
      const warning = screen.getByRole("alert");
      expect(warning).toHaveTextContent(
        direction?.directionSource === "straight_line"
          ? "自動ルート生成の利用上限に達したため、経路を表示できません。"
          : "経路を取得できませんでした。時間をおいて再度お試しください。",
      );
      expect(warning).not.toHaveTextContent(/マーカー|スタート|ゴール|直線/);
    },
  );
});

const draft = {
  id: 1,
  title: "2026/11/24のルート",
  status: "draft",
  direction: null,
  directionErrorCode: null,
  images: [],
  maxImagesPerRoute: 10,
} satisfies Parameters<typeof RouteDetailEdit>[0]["route"];

const titleField = () => screen.getByRole("textbox", { name: "ルート名" });
async function changeTitle(title: string) {
  await act(async () => {
    fireEvent.change(titleField(), { target: { value: title } });
  });
}

async function clickEnabledButton(name: string) {
  const button = screen.getByRole("button", { name });
  await waitFor(() => expect(button).toBeEnabled());
  await act(async () => {
    fireEvent.click(button);
  });
}

function attemptBrowserLeave() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("RouteDetailEditの保存", () => {
  it("仮名のまま下書きを完了できる", async () => {
    render(<RouteDetailEdit route={draft} />);
    await clickEnabledButton("完了");
    expect(updateDetails).not.toHaveBeenCalled();
    expect(completeRoute).toHaveBeenCalledExactlyOnceWith({ id: 1 });
    expect(push).toHaveBeenCalledWith("/routes/1");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("名前を保存してから下書きを完了する", async () => {
    render(<RouteDetailEdit route={draft} />);
    await changeTitle(" 夜のルート ");
    await clickEnabledButton("完了");
    expect(updateDetails).toHaveBeenCalledWith({ id: 1, title: "夜のルート" });
    expect(updateDetails.mock.invocationCallOrder[0]).toBeLessThan(
      completeRoute.mock.invocationCallOrder[0] ?? 0,
    );
    expect(titleField()).toHaveValue("夜のルート");
    expect(attemptBrowserLeave()).toBe(false);
  });

  it("完了済みなら名前だけを更新する", async () => {
    render(<RouteDetailEdit route={{ ...draft, status: "completed" }} />);
    expect(screen.getByRole("button", { name: "保存" })).toBeDisabled();
    await changeTitle("新しい名前");
    await clickEnabledButton("保存");
    expect(updateDetails).toHaveBeenCalledWith({ id: 1, title: "新しい名前" });
    expect(completeRoute).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/routes/1");
  });

  it("未変更なら確認なしで地図へ進む", async () => {
    const confirm = vi.spyOn(window, "confirm");
    render(<RouteDetailEdit route={draft} />);
    await clickEnabledButton("地図を編集");
    expect(confirm).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledExactlyOnceWith("/routes/1/edit");
    expect(updateDetails).not.toHaveBeenCalled();
    expect(completeRoute).not.toHaveBeenCalled();
  });

  it("未保存の変更があるときは確認し、許可された場合だけ保存せず地図へ進む", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<RouteDetailEdit route={draft} />);
    await changeTitle("");
    expect(attemptBrowserLeave()).toBe(true);
    await clickEnabledButton("地図を編集");
    expect(confirm).toHaveBeenCalledExactlyOnceWith(
      "未保存の変更があります。破棄して移動しますか？",
    );
    expect(push).not.toHaveBeenCalled();
    expect(titleField()).toHaveValue("");
    expect(attemptBrowserLeave()).toBe(true);

    confirm.mockReturnValue(true);
    await clickEnabledButton("地図を編集");
    expect(push).toHaveBeenCalledExactlyOnceWith("/routes/1/edit");
    expect(updateDetails).not.toHaveBeenCalled();
    expect(completeRoute).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("名前保存に失敗した場合は遷移せず入力を保持する", async () => {
    updateDetails.mockRejectedValue(new Error("failed"));
    render(<RouteDetailEdit route={draft} />);
    await changeTitle("保持する名前");
    await clickEnabledButton("完了");
    expect(push).not.toHaveBeenCalled();
    expect(completeRoute).not.toHaveBeenCalled();
    expect(titleField()).toHaveValue("保持する名前");
    expect(attemptBrowserLeave()).toBe(true);
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it("完了失敗後は保存済みの名前を保持して完了だけ再試行する", async () => {
    completeRoute.mockRejectedValueOnce(new Error("failed"));
    render(<RouteDetailEdit route={draft} />);
    await changeTitle(" 保存済みの名前 ");
    await clickEnabledButton("完了");
    expect(push).not.toHaveBeenCalled();
    expect(titleField()).toHaveValue("保存済みの名前");
    expect(attemptBrowserLeave()).toBe(false);
    await clickEnabledButton("完了");
    expect(updateDetails).toHaveBeenCalledOnce();
    expect(completeRoute).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith("/routes/1");
  });

  it.each(["", "   ", "a".repeat(257)])(
    "不正な名前では完了できず、入力エラーを表示する",
    async (title) => {
      render(<RouteDetailEdit route={draft} />);
      await changeTitle(title);
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "完了" })).toBeDisabled(),
      );
      await act(async () => {
        fireEvent.focus(titleField());
        fireEvent.blur(titleField());
      });
      const error = screen.getByRole("alert");
      expect(titleField()).toHaveAttribute("aria-describedby", error.id);
      expect(titleField()).toHaveAttribute("aria-invalid", "true");
      expect(updateDetails).not.toHaveBeenCalled();
      expect(completeRoute).not.toHaveBeenCalled();
      expect(push).not.toHaveBeenCalled();
    },
  );

  it("保存と地図への連続操作を重複送信せず、保存中は編集と戻る操作を無効化する", async () => {
    let finish: (() => void) | undefined;
    completeRoute.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    render(<RouteDetailEdit route={draft} />);
    const save = screen.getByRole("button", { name: "完了" });
    const editMap = screen.getByRole("button", { name: "地図を編集" });
    await waitFor(() => expect(save).toBeEnabled());
    act(() => {
      fireEvent.click(save);
      fireEvent.click(editMap);
    });
    await waitFor(() => expect(completeRoute).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "保存中..." })).toBeDisabled();
    expect(editMap).toBeDisabled();
    expect(titleField()).toBeDisabled();
    expect(screen.getByRole("button", { name: "画像を編集" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "ホームへ戻る" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await act(async () => finish?.());
    expect(push).toHaveBeenCalledExactlyOnceWith("/routes/1");
  });
});
