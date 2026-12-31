import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useRoutePointEditor } from "./useRoutePointEditor";

afterEach(() => {
  cleanup();
});

describe("useRoutePointEditor", () => {
  it("27地点まで追加し、連続操作でも28地点目を拒否し、削除後は再追加できる", async () => {
    const points = Array.from({ length: 26 }, (_, i) => ({
      lat: 35 + i / 100,
      lng: 135,
    }));
    const last = { lat: 36, lng: 136 };
    const extra = { lat: 37, lng: 137 };
    const { result } = renderHook(() => useRoutePointEditor(points));
    await act(async () => {
      result.current.togglePoint(last);
      result.current.togglePoint(extra);
    });
    expect(result.current.points).toEqual([...points, last]);
    await act(async () => result.current.togglePoint(last));
    expect(result.current.points).toEqual(points);
    await act(async () => result.current.togglePoint(extra));
    expect(result.current.points).toEqual([...points, extra]);
  });

  it("上限に達した保存済みルートでも追加を拒否する", async () => {
    const points = Array.from({ length: 27 }, (_, i) => ({
      lat: 35 + i / 100,
      lng: 135,
    }));
    const { result } = renderHook(() => useRoutePointEditor(points));
    await act(async () => result.current.togglePoint({ lat: 37, lng: 137 }));
    expect(result.current.points).toEqual(points);
  });
  it("選択地点の追加・削除とUndoで登録状態と操作可否を更新する", async () => {
    const point = { lat: 35, lng: 135 };
    const { result } = renderHook(() => useRoutePointEditor([]));
    expect(result.current.canTogglePoint).toBe(false);
    await act(async () => result.current.setSelectedPoint(point));
    expect(result.current.canTogglePoint).toBe(true);
    expect(result.current.isSelectedPointInRoute).toBe(false);
    await act(async () => result.current.toggleSelectedPoint());
    expect(result.current.points).toEqual([point]);
    expect(result.current.isSelectedPointInRoute).toBe(true);
    await act(async () => result.current.toggleSelectedPoint());
    expect(result.current.points).toEqual([]);
    await act(async () => result.current.undo());
    expect(result.current.isSelectedPointInRoute).toBe(true);
  });

  it.each([false, true])(
    "上限では登録済み地点だけ削除できる（%s）",
    async (registered) => {
      const points = Array.from({ length: 27 }, (_, index) => ({
        lat: 35 + index / 100,
        lng: 135,
      }));
      const selected = registered
        ? { lat: 35, lng: 135 }
        : { lat: 37, lng: 137 };
      const { result } = renderHook(() => useRoutePointEditor(points));
      await act(async () => result.current.setSelectedPoint(selected));
      expect(result.current.isSelectedPointInRoute).toBe(registered);
      expect(result.current.canTogglePoint).toBe(registered);
      await act(async () => result.current.toggleSelectedPoint());
      expect(result.current.points).toHaveLength(registered ? 26 : 27);
    },
  );

  it("再描画では編集を保持し、明示的なリセットで地点とUndo履歴を更新する", () => {
    const point = { lat: 1, lng: 2 };
    const { result, rerender } = renderHook(
      ({ points }) => useRoutePointEditor(points),
      { initialProps: { points: [point] } },
    );

    act(() => result.current.setSelectedPoint(point));
    act(() => result.current.toggleSelectedPoint());
    rerender({ points: [{ lat: 3, lng: 4 }] });
    expect(result.current.points).toEqual([]);
    expect(result.current.canUndo).toBe(true);

    act(() => result.current.reset([point]));
    expect(result.current.points).toEqual([point]);
    expect(result.current.isSelectedPointInRoute).toBe(true);
    expect(result.current.canUndo).toBe(false);
  });
});
