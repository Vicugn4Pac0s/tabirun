import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Home } from "./Home";

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock("next-auth/react", () => ({ signIn }));
vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => null,
}));
afterEach(cleanup);

describe("Home", () => {
  it("導入文とログイン案内を表示し、ボタンからログインを開始する", async () => {
    const user = userEvent.setup();
    render(<Home />);
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /次は、どこを\s*走ろう？/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "プロフィール" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "ログインして始める" }),
    );
    expect(signIn).toHaveBeenCalledExactlyOnceWith();
  });
});
