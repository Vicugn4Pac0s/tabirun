import type { UserProfileUpdateInput } from "~/shared/schemas";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { UserProfileEdit } from "./UserProfileEdit";

const { save, push, refresh, success, error, status } = vi.hoisted(() => ({
  save: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  status: { pending: false },
}));
const profile: UserProfileUpdateInput = {
  birthDate: "1990-01-01",
  gender: "male",
  pace: "6:00",
  height: 170,
  weight: 60,
};
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("sonner", () => ({ toast: { success, error } }));
vi.mock("~/frontend/features/user/api/useUpdateUserProfile", () => ({
  useUpdateUserProfile: () => ({
    updateUserProfile: save,
    isUpdating: status.pending,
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

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
});
afterAll(() => {
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

describe("UserProfileEdit", () => {
  it("変更なし・元に戻した入力では保存せず、既存のエラーを表示する", async () => {
    const user = userEvent.setup();
    render(<UserProfileEdit initialValues={profile} />);
    await user.click(screen.getByRole("button", { name: "保存する" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "1つ以上の項目を入力してください",
    );
    const weight = screen.getByRole("spinbutton", { name: "体重(kg)" });
    await user.clear(weight);
    await user.type(weight, "60");
    await user.click(screen.getByRole("button", { name: "保存する" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "1つ以上の項目を入力してください",
    );
    expect(save).not.toHaveBeenCalled();
  });
  it("4項目を空にして保存し、変更していないペースを送信しない", async () => {
    const user = userEvent.setup();
    render(<UserProfileEdit initialValues={profile} />);
    await user.clear(screen.getByLabelText("生年月日"));
    await user.clear(screen.getByRole("spinbutton", { name: "身長(cm)" }));
    await user.clear(screen.getByRole("spinbutton", { name: "体重(kg)" }));
    screen.getByRole("combobox", { name: "性別" }).focus();
    await user.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "男性" })).toHaveFocus(),
    );
    await user.keyboard("{Home}");
    await waitFor(() =>
      expect(screen.getByRole("option", { name: "未設定" })).toHaveFocus(),
    );
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("button", { name: "保存する" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        birthDate: null,
        gender: null,
        height: null,
        weight: null,
      }),
    );
  });

  it("全項目undefinedでは保存ボタン直前にエラーを表示し、入力後に保存できる", async () => {
    const user = userEvent.setup();
    render(
      <UserProfileEdit
        initialValues={{
          birthDate: undefined,
          gender: undefined,
          pace: undefined,
          height: undefined,
          weight: undefined,
        }}
      />,
    );
    const button = screen.getByRole("button", { name: "保存する" });
    await user.click(button);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("1つ以上の項目を入力してください");
    expect(alert).toHaveClass("text-destructive");
    expect(button.previousElementSibling).toBe(alert);
    expect(button).toBeEnabled();
    expect(save).not.toHaveBeenCalled();
    await user.type(
      screen.getByRole("spinbutton", { name: "身長(cm)" }),
      "170",
    );
    await user.click(button);
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        expect.objectContaining({ height: 170 }),
      ),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("保存成功時に通知し、ホームへ戻って表示を更新する", async () => {
    const user = userEvent.setup();
    render(<UserProfileEdit initialValues={profile} />);
    await user.clear(screen.getByRole("spinbutton", { name: "体重(kg)" }));
    await user.click(screen.getByRole("button", { name: "保存する" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("プロフィールを更新しました。"),
    );
    expect(save).toHaveBeenCalledWith({ weight: null });
    expect(push).toHaveBeenCalledWith("/");
    expect(refresh).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /ホームへ戻る/ })).toHaveAttribute(
      "href",
      "/",
    );
  });
  it("保存失敗を処理して画面を残し、再送信できる", async () => {
    save.mockRejectedValueOnce(new Error("server detail"));
    const user = userEvent.setup();
    render(<UserProfileEdit initialValues={profile} />);
    await user.clear(screen.getByRole("spinbutton", { name: "体重(kg)" }));
    await user.click(screen.getByRole("button", { name: "保存する" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "プロフィールを更新できませんでした。時間をおいて再度お試しください。",
      ),
    );
    expect(push).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(success).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "保存する" })).toBeEnabled();
    await user.clear(screen.getByRole("spinbutton", { name: "体重(kg)" }));
    await user.click(screen.getByRole("button", { name: "保存する" }));
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("プロフィールを更新しました。"),
    );
    expect(save).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith("/");
    expect(refresh).toHaveBeenCalledOnce();
  });
  it("連続送信とAPI処理中の送信を防ぎ、完了まで入力と保存ボタンを無効にする", async () => {
    let finish: () => void = vi.fn();
    save.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const user = userEvent.setup();
    const { rerender } = render(<UserProfileEdit initialValues={profile} />);
    await user.clear(screen.getByRole("spinbutton", { name: "体重(kg)" }));
    const form = screen
      .getByRole("button", { name: "保存する" })
      .closest("form");
    if (!form) throw new Error("プロフィール編集フォームが見つかりません");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "更新中..." })).toBeDisabled(),
    );
    expect(
      screen
        .getAllByRole("spinbutton")
        .every((input) => input.hasAttribute("disabled")),
    ).toBe(true);
    expect(push).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(push).toHaveBeenCalledExactlyOnceWith("/");
    expect(save).toHaveBeenCalledExactlyOnceWith({ weight: null });

    status.pending = true;
    rerender(<UserProfileEdit initialValues={profile} />);
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(save).toHaveBeenCalledOnce();
  });
  it("入力エラーでは送信せず、エラーをフィールドに表示する", async () => {
    const user = userEvent.setup();
    render(<UserProfileEdit initialValues={{ ...profile, height: -1 }} />);
    await user.click(screen.getByRole("button", { name: "保存する" }));
    await waitFor(() =>
      expect(
        screen.getByText("身長は1以上で入力してください"),
      ).toBeInTheDocument(),
    );
    const height = screen.getByRole("spinbutton", { name: "身長(cm)" });
    expect(height).toHaveAttribute("aria-invalid", "true");
    expect(height).toHaveAccessibleDescription("身長は1以上で入力してください");
    expect(screen.getByRole("alert")).toHaveClass("text-destructive");
    await user.clear(height);
    await user.type(height, "170");
    await waitFor(() =>
      expect(height).toHaveAttribute("aria-invalid", "false"),
    );
    expect(height).not.toHaveAttribute("aria-describedby");
    expect(save).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
  it.each([
    ["身長(cm)", "170.5", "身長は整数で入力してください", "171"],
    ["体重(kg)", "60.5", "体重は整数で入力してください", "61"],
  ])(
    "%s の小数を切り捨てず、整数に直すと保存できる",
    async (label, decimal, message, integer) => {
      const user = userEvent.setup();
      render(<UserProfileEdit initialValues={profile} />);
      const input = screen.getByRole("spinbutton", { name: label });
      expect(input).toHaveAttribute("step", "any");
      await user.clear(input);
      await user.type(input, decimal);
      await user.click(screen.getByRole("button", { name: "保存する" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(input).toHaveValue(Number(decimal));
      expect(input).toHaveAccessibleDescription(message);
      expect(save).not.toHaveBeenCalled();
      await user.clear(input);
      await user.type(input, integer);
      await user.click(screen.getByRole("button", { name: "保存する" }));
      await waitFor(() =>
        expect(save).toHaveBeenCalledWith({
          [label === "身長(cm)" ? "height" : "weight"]: Number(integer),
        }),
      );
    },
  );
});
