import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouteDeleteInput } from "~/shared/schemas";
import { useDeleteRoute } from "./useDeleteRoute";

const { invalidateList, invalidateDetail, invalidateDrafts, useMutation } =
  vi.hoisted(() => ({
    invalidateList: vi.fn(),
    invalidateDrafts: vi.fn(),
    invalidateDetail: vi.fn(),
    useMutation:
      vi.fn<
        (options: {
          onSuccess: (
            data: undefined,
            input: RouteDeleteInput,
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
    route: { delete: { useMutation } },
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const input = { id: 42 };

describe("useDeleteRoute", () => {
  it.each([
    {
      name: "成功時は一覧と対象の詳細をinvalidateする",
      fails: false,
      list: 1,
      detail: { id: 42 } as const,
    },
    {
      name: "失敗時はinvalidateしない",
      fails: true,
      list: 0,
      detail: null,
    },
  ])("$name", async ({ fails, list, detail }) => {
    const error = new Error("save failed");
    const mutateAsync = vi.fn(async (value: RouteDeleteInput) => {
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
    const { result } = renderHook(() => useDeleteRoute());
    if (fails) {
      await expect(result.current.deleteRoute(input)).rejects.toBe(error);
    } else {
      await act(() => result.current.deleteRoute(input));
      expect(mutateAsync).toHaveBeenCalledWith(input);
    }
    expect(invalidateList).toHaveBeenCalledTimes(list);
    expect(invalidateDrafts).toHaveBeenCalledTimes(list);
    if (detail) {
      expect(invalidateDetail).toHaveBeenCalledExactlyOnceWith(detail);
    } else {
      expect(invalidateDetail).not.toHaveBeenCalled();
    }
  });
});
