import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteDeleteRefreshError, useDeleteRoute } from "./useDeleteRoute";

const { invalidateList, invalidateDetail, invalidateDrafts, mutateAsync } =
  vi.hoisted(() => ({
    invalidateList: vi.fn(),
    invalidateDrafts: vi.fn(),
    invalidateDetail: vi.fn(),
    mutateAsync: vi.fn(),
  }));

vi.mock("~/trpc/react", () => ({
  api: {
    useUtils: () => ({
      route: {
        getByUser: { invalidate: invalidateList },
        getDrafts: { invalidate: invalidateDrafts },
        getById: { invalidate: invalidateDetail },
      },
    }),
    route: {
      delete: {
        useMutation: () => ({
          mutateAsync,
          isPending: false,
          error: null,
          reset: vi.fn(),
        }),
      },
    },
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  mutateAsync.mockResolvedValue(undefined);
});
afterEach(cleanup);

const input = { id: 42 };

describe("useDeleteRoute", () => {
  it("個別削除の成功時は一覧を更新し、対象の詳細は再取得せず無効化する", async () => {
    const { result } = renderHook(() => useDeleteRoute());
    await act(() => result.current.deleteRoute(input));
    expect(mutateAsync).toHaveBeenCalledExactlyOnceWith(input);
    expect(invalidateList).toHaveBeenCalledOnce();
    expect(invalidateDrafts).toHaveBeenCalledOnce();
    expect(invalidateDetail).toHaveBeenCalledExactlyOnceWith(input, {
      refetchType: "none",
    });
  });

  it("個別削除の失敗時はinvalidateせずエラーを返す", async () => {
    const error = new Error("failed");
    mutateAsync.mockRejectedValueOnce(error);
    const { result } = renderHook(() => useDeleteRoute());
    await expect(result.current.deleteRoute(input)).rejects.toBe(error);
    expect(invalidateList).not.toHaveBeenCalled();
    expect(invalidateDrafts).not.toHaveBeenCalled();
    expect(invalidateDetail).not.toHaveBeenCalled();
  });

  it.each([0, 1, 2])(
    "一括削除は失敗が%d件でも全件処理後に1回ずつinvalidateする",
    async (failedCount) => {
      let calls = 0;
      mutateAsync.mockImplementation(async () => {
        expect(invalidateList).not.toHaveBeenCalled();
        expect(invalidateDrafts).not.toHaveBeenCalled();
        expect(invalidateDetail).not.toHaveBeenCalled();
        if (calls++ < failedCount) throw new Error("failed");
      });
      const { result } = renderHook(() => useDeleteRoute());
      await act(async () => {
        expect(await result.current.deleteRoutes([42, 43])).toEqual({
          failedCount,
        });
      });
      expect(mutateAsync.mock.calls).toEqual([[{ id: 42 }], [{ id: 43 }]]);
      expect(invalidateList).toHaveBeenCalledOnce();
      expect(invalidateDrafts).toHaveBeenCalledOnce();
      expect(invalidateDetail).toHaveBeenCalledExactlyOnceWith(undefined, {
        refetchType: "none",
      });
    },
  );

  it.each(["single", "all"] as const)(
    "%sの削除状態はキャッシュ更新が終わるまで維持する",
    async (mode) => {
      let finish: (() => void) | undefined;
      invalidateDrafts.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      );
      const { result } = renderHook(() => useDeleteRoute());
      let pending: Promise<unknown> | undefined;
      await act(async () => {
        pending =
          mode === "single"
            ? result.current.deleteRoute(input)
            : result.current.deleteRoutes([42]);
      });
      expect(result.current.isDeleting).toBe(true);
      await act(async () => {
        finish?.();
        await pending;
      });
      expect(result.current.isDeleting).toBe(false);
    },
  );

  it("空の一括削除ではAPIもinvalidateも呼ばない", async () => {
    const { result } = renderHook(() => useDeleteRoute());
    await expect(result.current.deleteRoutes([])).resolves.toEqual({
      failedCount: 0,
    });
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(invalidateList).not.toHaveBeenCalled();
  });

  it("個別削除後の更新失敗は削除失敗と区別できる", async () => {
    invalidateDrafts.mockRejectedValueOnce(new Error("refresh failed"));
    const { result } = renderHook(() => useDeleteRoute());
    await act(async () => {
      await expect(result.current.deleteRoute(input)).rejects.toBeInstanceOf(
        RouteDeleteRefreshError,
      );
    });
    expect(mutateAsync).toHaveBeenCalledExactlyOnceWith(input);
    expect(result.current.isDeleting).toBe(false);
  });

  it("削除後のキャッシュ更新失敗は呼び出し元へ返す", async () => {
    const error = new Error("refresh failed");
    invalidateDrafts.mockRejectedValueOnce(error);
    const { result } = renderHook(() => useDeleteRoute());
    await expect(result.current.deleteRoutes([42])).rejects.toBe(error);
    expect(mutateAsync).toHaveBeenCalledExactlyOnceWith(input);
  });
});
