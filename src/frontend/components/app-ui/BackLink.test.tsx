import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BackLink } from "./BackLink";

afterEach(cleanup);

describe("BackLink", () => {
  it("ラベルをリンク名にして指定先へ戻る", () => {
    render(<BackLink href="/routes/42">ルート詳細に戻る</BackLink>);
    const link = screen.getByRole("link", { name: "ルート詳細に戻る" });
    expect(link).toHaveAttribute("href", "/routes/42");
    expect(link).not.toHaveAttribute("aria-disabled");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("無効時はクリックを抑止し、Tab移動の対象から外す", () => {
    render(
      <BackLink href="/" disabled>
        ホームへ戻る
      </BackLink>,
    );
    const link = screen.getByRole("link", { name: "ホームへ戻る" });
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "-1");
    expect(fireEvent.click(link)).toBe(false);
  });
});
