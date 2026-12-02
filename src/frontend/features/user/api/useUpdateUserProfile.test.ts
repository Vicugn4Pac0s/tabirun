import type { UserProfileUpdateInput } from "~/shared/schemas";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useUpdateUserProfile } from "./useUpdateUserProfile";

const { invalidate, useMutation } = vi.hoisted(() => ({
  invalidate: vi.fn(),
  useMutation:
    vi.fn<(options: { onSuccess: () => Promise<void> }) => unknown>(),
}));
vi.mock("~/trpc/react", () => ({
  api: {
    useUtils: () => ({ user: { getCurrent: { invalidate } } }),
    user: { updateProfile: { useMutation } },
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const input: UserProfileUpdateInput = {
  birthDate: "1990-01-01",
  gender: "male",
  pace: "6:00",
  height: 170,
  weight: 60,
};

describe("useUpdateUserProfile", () => {
  it.each([
    {
      name: "成功時は現在のプロフィールをinvalidateする",
      fails: false,
      calls: 1,
    },
    { name: "失敗時はinvalidateしない", fails: true, calls: 0 },
  ])("$name", async ({ fails, calls }) => {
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
    const { result } = renderHook(() => useUpdateUserProfile());
    if (fails) {
      await expect(result.current.updateUserProfile(input)).rejects.toBe(error);
    } else {
      await act(() => result.current.updateUserProfile(input));
      expect(mutateAsync).toHaveBeenCalledWith(input);
    }
    expect(invalidate).toHaveBeenCalledTimes(calls);
  });
});
