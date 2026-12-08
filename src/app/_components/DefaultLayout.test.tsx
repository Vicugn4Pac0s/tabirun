import type { Session } from "next-auth";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DefaultLayout } from "./DefaultLayout";

const session: Session = {
  user: { id: "owner", isAdmin: false, name: "ランナー" },
  expires: "2099-01-01T00:00:00.000Z",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DefaultLayout", () => {
  it("未ログインでは共通ヘッダーにログインボタンとページ内容を表示する", () => {
    render(
      <DefaultLayout session={null}>
        <p>ページ内容</p>
      </DefaultLayout>,
    );
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("main").contains(screen.getByRole("banner"))).toBe(
      false,
    );
    expect(
      screen.getByRole("link", { name: "TABIRUN トップ" }),
    ).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("button", { name: "ログイン" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "ユーザーメニュー" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("ページ内容");
  });

  it("ログイン済みならユーザーメニューからプロフィールへ進める", async () => {
    const user = userEvent.setup();
    render(
      <DefaultLayout session={session}>
        <p>ページ内容</p>
      </DefaultLayout>,
    );
    expect(
      screen.queryByRole("button", { name: "ログイン" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ユーザーメニュー" }));
    expect(
      screen.getByRole("menuitem", { name: "プロフィール" }),
    ).toHaveAttribute("href", "/settings/profile");
  });

  it("セッション未指定のエラー画面でも取得後にログイン状態を表示する", async () => {
    const fetchSession = vi.fn(
      async () => new Response(JSON.stringify(session)),
    );
    vi.stubGlobal("fetch", fetchSession);
    render(
      <DefaultLayout>
        <p>エラーの案内</p>
      </DefaultLayout>,
    );
    expect(
      await screen.findByRole("button", { name: "ユーザーメニュー" }),
    ).toBeInTheDocument();
    expect(fetchSession).toHaveBeenCalled();
    expect(screen.getByRole("main")).toHaveTextContent("エラーの案内");
  });
});
