import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRouteEditMap } from "./useRouteEditMap";
const { updatePoints, push, refresh, removeRoute } = vi.hoisted(() => ({
  removeRoute: vi.fn(),
  updatePoints: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("./useRouteDelete", () => ({
  useRouteDelete: () => ({ remove: removeRoute, isDeleting: false }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("../api/useUpdateRoutePoints", () => ({
  useUpdateRoutePoints: () => ({ updatePoints, isUpdating: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const route = {
  id: 1,
  status: "completed",
  points: [
    { lat: 35, lng: 135 },
    { lat: 36, lng: 136 },
  ],
} satisfies Parameters<typeof useRouteEditMap>[0];
const extra = { lat: 37, lng: 137 };
beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("useRouteEditMap", () => {
  it.each(["draft", "completed"] as const)(
    "%sの地点だけを更新し、状態に応じた画面へ戻る",
    async (status) => {
      const { result } = renderHook(() =>
        useRouteEditMap({ ...route, status }),
      );
      act(() => result.current.editor.togglePoint(extra));
      await act(() => result.current.save());
      expect(updatePoints).toHaveBeenCalledExactlyOnceWith({
        id: 1,
        points: [...route.points, extra],
      });
      expect(push).toHaveBeenCalledWith(
        status === "draft" ? "/routes/1/details" : "/routes/1",
      );
      expect(refresh).toHaveBeenCalledOnce();
      expect(result.current.editor.isDirty).toBe(false);
    },
  );
  it("未変更や2地点未満では送信しない", async () => {
    const { result } = renderHook(() => useRouteEditMap(route));
    await act(() => result.current.save());
    act(() => result.current.editor.togglePoint(route.points[0] ?? extra));
    await act(() => result.current.save());
    expect(updatePoints).not.toHaveBeenCalled();
  });
  it("保存失敗時は地点を保持して再試行する", async () => {
    updatePoints.mockRejectedValueOnce(new Error("failed"));
    const { result } = renderHook(() => useRouteEditMap(route));
    act(() => result.current.editor.togglePoint(extra));
    await act(() => result.current.save());
    expect(result.current.editor.points).toEqual([...route.points, extra]);
    expect(result.current.editor.isDirty).toBe(true);
    expect(push).not.toHaveBeenCalled();
    await act(() => result.current.save());
    expect(push).toHaveBeenCalledWith("/routes/1");
  });
  it("連続送信を1回にし、保存中はリセットしない", async () => {
    const confirm = vi.spyOn(window, "confirm");
    let finish: (() => void) | undefined;
    updatePoints.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = renderHook(() => useRouteEditMap(route));
    act(() => result.current.editor.togglePoint(extra));
    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.save();
      void result.current.save();
    });
    await waitFor(() => expect(updatePoints).toHaveBeenCalledOnce());
    expect(result.current.isSaving).toBe(true);
    expect(result.current.editor.canTogglePoint).toBe(false);
    act(() => result.current.editor.reset());
    await act(() => result.current.remove());
    expect(removeRoute).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    await act(async () => {
      finish?.();
      await pending;
    });
    expect(push).toHaveBeenCalledOnce();
    expect(result.current.isSaving).toBe(false);
  });
  it("削除中に保存と重複削除を実行しない", async () => {
    let finish: (() => void) | undefined;
    removeRoute.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = renderHook(() => useRouteEditMap(route));
    act(() => result.current.editor.togglePoint(extra));
    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.remove();
    });
    await act(async () => {
      await result.current.save();
      await result.current.remove();
    });
    expect(updatePoints).not.toHaveBeenCalled();
    expect(removeRoute).toHaveBeenCalledOnce();
    await act(async () => {
      finish?.();
      await pending;
    });
  });
  it("再描画で地点を上書きせず、リセットと離脱確認を行う", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { result, rerender } = renderHook(
      ({ initial }) => useRouteEditMap(initial),
      { initialProps: { initial: route } },
    );
    act(() => result.current.editor.togglePoint(extra));
    rerender({ initial: { ...route, points: [] } });
    expect(result.current.editor.points).toEqual([...route.points, extra]);
    expect(result.current.editor.confirmDiscard()).toBe(false);
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    act(() => result.current.editor.reset());
    expect(result.current.editor.points).toHaveLength(3);
    confirm.mockReturnValue(true);
    act(() => result.current.editor.reset());
    expect(result.current.editor.points).toEqual(route.points);
    expect(result.current.editor.isDirty).toBe(false);
  });
});
