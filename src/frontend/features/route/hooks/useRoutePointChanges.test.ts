import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRoutePointChanges } from "./useRoutePointChanges";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useRoutePointChanges", () => {
  it("未変更なら確認せず、変更を破棄すると保存済み地点へ戻せる", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const savedPoints = [{ lat: 35, lng: 135 }];
    const editedPoints = [...savedPoints, { lat: 36, lng: 136 }];
    const reset = vi.fn();
    const { result, rerender } = renderHook(
      ({ points }) => useRoutePointChanges({ points, reset }),
      { initialProps: { points: savedPoints } },
    );

    act(() => result.current.discardChanges());
    expect(confirm).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();

    rerender({ points: editedPoints });
    act(() => result.current.discardChanges());
    expect(confirm).toHaveBeenCalledOnce();
    expect(reset).toHaveBeenCalledExactlyOnceWith(savedPoints);
  });
});
