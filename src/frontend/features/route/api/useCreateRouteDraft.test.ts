import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCreateRouteDraft } from "./useCreateRouteDraft";

const { invalidateList, invalidateDrafts, invalidateDetail, useMutation } =
  vi.hoisted(() => ({
    invalidateList: vi.fn(),
    invalidateDrafts: vi.fn(),
    invalidateDetail: vi.fn(),
    useMutation:
      vi.fn<(options: { onSuccess: () => Promise<void> }) => unknown>(),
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
    route: { createDraft: { useMutation } },
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const input = {
  points: [
    { lat: 35, lng: 139 },
    { lat: 36, lng: 140 },
  ],
};

describe("useCreateRouteDraft", () => {
  it.each([
    {
      name: "成功時は下書き一覧だけをinvalidateする",
      fails: false,
      list: 0,
      drafts: 1,
      detail: 0,
    },
    {
      name: "失敗時はinvalidateしない",
      fails: true,
      list: 0,
      drafts: 0,
      detail: 0,
    },
  ])("$name", async ({ fails, list, drafts, detail }) => {
    const error = new Error("save failed");
    const mutateAsync = vi.fn(async () => {
      if (fails) throw error;
      const options = useMutation.mock.calls.at(-1)?.[0];
      if (!options) throw new Error("mutation options were not captured");
      await options.onSuccess();
    });
    useMutation.mockReturnValue({
      mutateAsync,
      isPending: false,
      error: null,
      reset: vi.fn(),
    });
    const { result } = renderHook(() => useCreateRouteDraft());
    if (fails) {
      await expect(result.current.createDraft(input)).rejects.toBe(error);
    } else {
      await act(() => result.current.createDraft(input));
      expect(mutateAsync).toHaveBeenCalledWith(input);
    }
    expect(invalidateList).toHaveBeenCalledTimes(list);
    expect(invalidateDrafts).toHaveBeenCalledTimes(drafts);
    expect(invalidateDetail).toHaveBeenCalledTimes(detail);
  });
});
