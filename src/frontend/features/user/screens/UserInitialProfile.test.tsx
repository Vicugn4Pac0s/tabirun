import type { UserInitialProfileInput } from "~/shared/schemas";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserInitialProfile } from "./UserInitialProfile";

const { save, refresh, success, error, status } = vi.hoisted(() => ({
  save: vi.fn(),
  refresh: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  status: { pending: false },
}));
const profile: UserInitialProfileInput = {
  birthDate: "1990-01-01",
  gender: "male",
  pace: "6:00",
  height: 170,
  weight: 60,
};
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { success, error } }));
vi.mock("~/frontend/features/user/api/useCompleteInitialProfile", () => ({
  useCompleteInitialProfile: () => ({
    completeInitialProfile: save,
    isCompleting: status.pending,
  }),
}));
vi.mock("~/frontend/features/pace/api/usePacesQuery", () => ({
  usePacesQuery: () => ({ paces: [{ value: "6:00" }], error: null }),
}));

beforeEach(() => {
  status.pending = false;
  save.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("UserInitialProfile", () => {
  it("保存成功時に通知し、現在のページを再取得する", async () => {
    const user = userEvent.setup();
    render(<UserInitialProfile initialValues={profile} />);
    await user.click(screen.getByRole("button", { name: "初期設定を完了" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("初期設定を保存しました。"),
    );
    expect(save).toHaveBeenCalledWith(profile);
    expect(refresh).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
  });
  it("保存失敗を処理して画面を残し、再送信できる", async () => {
    save.mockRejectedValueOnce(new Error("server detail"));
    const user = userEvent.setup();
    render(<UserInitialProfile initialValues={profile} />);
    await user.click(screen.getByRole("button", { name: "初期設定を完了" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "初期設定を保存できませんでした。時間をおいて再度お試しください。",
      ),
    );
    expect(refresh).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "初期設定を完了" }),
    ).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "初期設定を完了" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("初期設定を保存しました。"),
    );
    expect(save).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledOnce();
  });
  it("連続送信とAPI処理中の送信を防ぐ", async () => {
    let finish: () => void = vi.fn();
    save.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { rerender } = render(<UserInitialProfile initialValues={profile} />);
    const form = screen
      .getByRole("button", { name: "初期設定を完了" })
      .closest("form");
    if (!form) throw new Error("初期設定フォームが見つかりません");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "保存中..." })).toBeDisabled();
    expect(refresh).not.toHaveBeenCalled();

    await act(async () => finish());
    expect(refresh).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledOnce();

    status.pending = true;
    rerender(<UserInitialProfile initialValues={profile} />);
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(save).toHaveBeenCalledOnce();
  });
  it("初回設定の必須項目が未入力なら送信しない", async () => {
    const user = userEvent.setup();
    render(<UserInitialProfile initialValues={{}} />);
    await user.click(screen.getByRole("button", { name: "初期設定を完了" }));
    await waitFor(() => expect(screen.getAllByRole("alert")).toHaveLength(5));
    for (const [label, message] of [
      ["生年月日", "生年月日を入力してください"],
      ["性別", "性別を選択してください"],
      ["ランニングのペース", "ペースを選択してください"],
      ["身長(cm)", "身長を入力してください"],
      ["体重(kg)", "体重を入力してください"],
    ] as const) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription(message);
    }
    expect(screen.getAllByRole("alert")).toHaveLength(5);
    expect(save).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
  it.each([
    ["身長(cm)", "170.5", "身長は整数で入力してください", "170"],
    ["体重(kg)", "60.5", "体重は整数で入力してください", "60"],
  ])(
    "%s の小数を切り捨てず、整数に直すと保存できる",
    async (label, decimal, message, integer) => {
      const user = userEvent.setup();
      render(<UserInitialProfile initialValues={profile} />);
      const input = screen.getByRole("spinbutton", { name: label });
      expect(input).toHaveAttribute("step", "any");
      await user.clear(input);
      await user.type(input, decimal);
      await user.click(screen.getByRole("button", { name: "初期設定を完了" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(input).toHaveValue(Number(decimal));
      expect(input).toHaveAccessibleDescription(message);
      expect(save).not.toHaveBeenCalled();
      await user.clear(input);
      await user.type(input, integer);
      await user.click(screen.getByRole("button", { name: "初期設定を完了" }));
      await waitFor(() => expect(save).toHaveBeenCalledWith(profile));
    },
  );
});
