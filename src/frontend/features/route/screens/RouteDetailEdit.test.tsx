import { cleanup, render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RouteUpdateDetailsInput } from "~/shared/schemas";
import { RouteDetailEdit } from "./RouteDetailEdit";

vi.mock("../hooks/useRouteDetailEdit", () => ({
  useRouteDetailEdit: (route: RouteUpdateDetailsInput) => ({
    form: useForm<RouteUpdateDetailsInput>({ defaultValues: route }),
    save: vi.fn(),
    editMap: vi.fn(),
    isSaving: false,
    canSave: true,
    confirmNavigation: () => true,
  }),
}));
vi.mock("../components/RouteImageEditor", () => ({
  RouteImageEditor: () => null,
}));
afterEach(cleanup);

describe("RouteDetailEditの戻りリンク", () => {
  it("下書きはホームへのリンクだけを表示する", () => {
    render(
      <RouteDetailEdit
        route={{
          id: 42,
          images: [],
          maxImagesPerRoute: 10,
          title: "下書き",
          status: "draft",
          direction: null,
          directionErrorCode: null,
        }}
      />,
    );
    expect(screen.getByRole("link", { name: "ホームへ戻る" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "ルート名" }),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "ルート名" })).toHaveValue(
      "下書き",
    );
    expect(screen.queryByRole("link", { name: "ルート詳細に戻る" })).toBeNull();
    expect(screen.queryByRole("link", { name: "ルート作成に戻る" })).toBeNull();
  });

  it("完了済みは閲覧ページへのリンクだけを表示する", () => {
    render(
      <RouteDetailEdit
        route={{
          id: 42,
          images: [],
          maxImagesPerRoute: 10,
          title: "完了済み",
          status: "completed",
          direction: null,
          directionErrorCode: null,
        }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "ルート詳細に戻る" }),
    ).toHaveAttribute("href", "/routes/42");
    expect(screen.queryByRole("link", { name: "ホームへ戻る" })).toBeNull();
  });
  it.each([
    {
      direction: {
        directionSource: "straight_line" as const,
        encodedPolyline: null,
        distanceMeters: null,
        duration: null,
        directionCalculatedAt: new Date(),
        directionPointsHash: "hash",
        path: [],
      },
      directionErrorCode: null,
    },
    { direction: null, directionErrorCode: "INTERNAL_SERVER_ERROR" as const },
  ])(
    "経路を表示できない警告は地図やマーカーの表示に言及しない（%j）",
    ({ direction, directionErrorCode }) => {
      render(
        <RouteDetailEdit
          route={{
            id: 42,
            images: [],
            maxImagesPerRoute: 10,
            title: "ルート",
            status: "completed",
            direction,
            directionErrorCode,
          }}
        />,
      );
      const warning = screen.getByRole("alert");
      expect(warning).toHaveTextContent(
        direction?.directionSource === "straight_line"
          ? "自動ルート生成の利用上限に達したため、経路を表示できません。"
          : "経路を取得できませんでした。時間をおいて再度お試しください。",
      );
      expect(warning).not.toHaveTextContent(/マーカー|スタート|ゴール|直線/);
    },
  );
});
