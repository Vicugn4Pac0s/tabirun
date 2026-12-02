import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouteUpdateDetailsInput } from "~/shared/schemas";
import { useUpdateRouteDetails } from "./useUpdateRouteDetails";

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
            input: RouteUpdateDetailsInput,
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
    route: { updateDetails: { useMutation } },
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const input = { id: 42, title: "名前" };

describe("useUpdateRouteDetails", () => {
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
    const mutateAsync = vi.fn(async (value: RouteUpdateDetailsInput) => {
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
    const { result } = renderHook(() => useUpdateRouteDetails());
    if (fails) {
      await expect(result.current.updateDetails(input)).rejects.toBe(error);
    } else {
      await act(() => result.current.updateDetails(input));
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
