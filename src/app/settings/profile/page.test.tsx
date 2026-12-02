import type { ReactNode } from "react";
import type * as ProfileModule from "~/server/features/user/service";
import { db } from "~/server/db";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserProfileEditPage from "./page";
const { auth, getUserProfileSettings, screenProps, initialScreenProps } =
  vi.hoisted(() => ({
    auth: vi.fn(),
    getUserProfileSettings: vi.fn(),
    screenProps: vi.fn(),
    initialScreenProps: vi.fn(),
  }));
vi.mock("~/frontend/features/user/screens/UserInitialProfile", () => ({
  UserInitialProfile: (props: unknown) => {
    initialScreenProps(props);
    return <h1>初期設定</h1>;
  },
}));
vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("~/frontend/features/auth/components/AuthUserMenu", () => ({
  AuthUserMenu: () => <button>ユーザーメニュー</button>,
}));
vi.mock("server-only", () => ({}));
vi.mock("~/server/auth", () => ({ auth }));
vi.mock("~/server/db", () => ({ db: {} }));
vi.mock("~/server/features/user/service", async (importOriginal) => ({
  ...(await importOriginal<typeof ProfileModule>()),
  getUserProfileSettings,
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
vi.mock("~/frontend/features/user/screens/UserProfileEdit", () => ({
  UserProfileEdit: (props: unknown) => {
    screenProps(props);
    return <h1>プロフィールを編集</h1>;
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  auth.mockResolvedValue({ user: { id: "owner" } });
  getUserProfileSettings.mockResolvedValue({
    profileCompletedAt: new Date(),
    birthDate: "1990-01-01",
    gender: "male",
    pace: "6:00",
    height: 170,
    weight: 60,
  });
});
afterEach(cleanup);
describe("UserProfileEditPage", () => {
  it("ログインユーザーのプロフィールを取得して初期値として渡す", async () => {
    render(await UserProfileEditPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "プロフィールを編集" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "TABIRUN トップ" }),
    ).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("button", { name: "ユーザーメニュー" }),
    ).toBeInTheDocument();
    expect(getUserProfileSettings).toHaveBeenCalledWith(db, "owner");
    expect(screenProps).toHaveBeenCalledWith({
      initialValues: {
        birthDate: "1990-01-01",
        gender: "male",
        pace: "6:00",
        height: 170,
        weight: 60,
      },
    });
  });
  it("任意項目のnullを未入力として渡す", async () => {
    getUserProfileSettings.mockResolvedValue({
      profileCompletedAt: new Date(),
      birthDate: null,
      gender: null,
      pace: null,
      height: null,
      weight: null,
    });
    render(await UserProfileEditPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screenProps).toHaveBeenCalledWith({
      initialValues: {
        birthDate: undefined,
        gender: undefined,
        pace: undefined,
        height: undefined,
        weight: undefined,
      },
    });
  });
  it.each([null, new Date()])(
    "DBの選択肢外の性別を未選択として初回設定・編集フォームへ渡す（%s）",
    async (profileCompletedAt) => {
      getUserProfileSettings.mockResolvedValue({
        profileCompletedAt,
        gender: "invalid",
      });
      render(await UserProfileEditPage());
      expect(screen.getAllByRole("main")).toHaveLength(1);
      const formProps = profileCompletedAt ? screenProps : initialScreenProps;
      expect(formProps).toHaveBeenCalledWith({
        initialValues: {
          birthDate: undefined,
          gender: undefined,
          pace: undefined,
          height: undefined,
          weight: undefined,
        },
      });
    },
  );
  it("未ログインならログイン案内を表示し、取得しない", async () => {
    auth.mockResolvedValue(null);
    render(await UserProfileEditPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "ログインが必要です" }),
    ).toBeInTheDocument();
    expect(getUserProfileSettings).not.toHaveBeenCalled();
  });
  it("ユーザーが存在しなければホームへ戻す", async () => {
    getUserProfileSettings.mockResolvedValue(undefined);
    await expect(UserProfileEditPage()).rejects.toThrow("REDIRECT:/");
  });
  it("プロフィール未完了なら初回設定を表示する", async () => {
    getUserProfileSettings.mockResolvedValue({ profileCompletedAt: null });
    render(await UserProfileEditPage());
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "初期設定" }),
    ).toBeInTheDocument();
  });
});
