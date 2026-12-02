import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouteUpdatePointsInput } from "~/shared/schemas";
import { useUpdateRoutePoints } from "./useUpdateRoutePoints";

const { invalidateList, invalidateDrafts, invalidateDetail, useMutation } =
  vi.hoisted(() => ({
    invalidateList: vi.fn(),
    invalidateDrafts: vi.fn(),
    invalidateDetail: vi.fn(),
    useMutation:
      vi.fn<
        (options: {
          onSuccess: (
            data: undefined,
            input: RouteUpdatePointsInput,
          ) => Promise<void>;
        }) => unknown
      >(),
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
    route: { updatePoints: { useMutation } },
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const input = {
  id: 42,
  points: [
    { lat: 35, lng: 139 },
    { lat: 36, lng: 140 },
  ],
};

describe("useUpdateRoutePoints", () => {
  it.each([
    {
      name: "成功時は詳細と両一覧をinvalidateする",
      fails: false,
      list: 1,
      drafts: 1,
      detail: { id: 42 } as const,
    },
    {
      name: "失敗時はinvalidateしない",
      fails: true,
      list: 0,
      drafts: 0,
      detail: null,
    },
  ])("$name", async ({ fails, list, drafts, detail }) => {
    const error = new Error("save failed");
    const mutateAsync = vi.fn(async (value: RouteUpdatePointsInput) => {
      if (fails) throw error;
      const options = useMutation.mock.calls.at(-1)?.[0];
      if (!options) throw new Error("mutation options were not captured");
      await options.onSuccess(undefined, value);
    });
    useMutation.mockReturnValue({
      mutateAsync,
      isPending: false,
      error: null,
      reset: vi.fn(),
    });
    const { result } = renderHook(() => useUpdateRoutePoints());
    if (fails) {
      await expect(result.current.updatePoints(input)).rejects.toBe(error);
    } else {
      await act(() => result.current.updatePoints(input));
      expect(mutateAsync).toHaveBeenCalledWith(input);
    }
    expect(invalidateList).toHaveBeenCalledTimes(list);
    expect(invalidateDrafts).toHaveBeenCalledTimes(drafts);
    if (detail) {
      expect(invalidateDetail).toHaveBeenCalledExactlyOnceWith(detail);
    } else {
      expect(invalidateDetail).not.toHaveBeenCalled();
    }
  });
});
