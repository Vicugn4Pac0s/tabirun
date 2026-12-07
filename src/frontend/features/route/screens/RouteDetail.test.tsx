import userEvent from "@testing-library/user-event";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteDetail } from "./RouteDetail";
import type { ComponentProps } from "react";
import type { RouteMapCanvas } from "../components/RouteMapCanvas";
import { GOOGLE_MAP_DEFAULT_CENTER } from "~/frontend/config";

vi.mock("embla-carousel-react", () => ({
  default: () => [() => undefined, undefined],
}));

const { remove, deletionStatus, renderMapView, useRouteImagesQuery } =
  vi.hoisted(() => ({
    remove: vi.fn(),
    deletionStatus: { isDeleting: false },
    renderMapView: vi.fn(),
    useRouteImagesQuery: vi.fn(),
  }));
vi.mock("../api/useRouteImagesQuery", () => ({ useRouteImagesQuery }));
vi.mock("../hooks/useRouteDelete", () => ({
  useRouteDelete: () => ({ remove, isDeleting: deletionStatus.isDeleting }),
}));
vi.mock("../components/RouteMapCanvas", () => ({
  RouteMapCanvas: (props: ComponentProps<typeof RouteMapCanvas>) => {
    renderMapView(props);
    return <div />;
  },
}));
vi.mock("~/frontend/features/user/api/useCurrentUserQuery", () => ({
  useCurrentUserQuery: () => ({ user: { pace: "5:00", weight: 60 } }),
}));
vi.mock("~/frontend/features/pace/components/PaceSelect", () => ({
  default: () => <span>設定ペース</span>,
}));
const route = {
  id: 1,
  title: "朝のルート",
  status: "completed",
  createdById: "owner",
  createdAt: new Date("2026-10-24"),
  updatedAt: null,
  direction: null,
  directionErrorCode: null,
  images: [],
  maxImagesPerRoute: 10,
  points: [
    { lat: 35, lng: 135 },
    { lat: 36, lng: 136 },
  ],
} satisfies ComponentProps<typeof RouteDetail>["route"];
beforeEach(() => {
  vi.clearAllMocks();
  deletionStatus.isDeleting = false;
  useRouteImagesQuery.mockImplementation(
    (
      _routeId: number,
      {
        initialData,
      }: { initialData: ComponentProps<typeof RouteDetail>["route"] },
    ) => ({
      data: { images: initialData.images },
    }),
  );
});
afterEach(cleanup);

describe("RouteDetail", () => {
  it("経路がなくても始終点の地図と下見・編集へのリンクを表示する", () => {
    render(<RouteDetail route={route} />);
    expect(
      screen.getByRole("heading", { name: "朝のルート" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Street Viewで道を見る" }),
    ).toHaveAttribute("href", "/routes/1/preview");
    expect(screen.getByRole("link", { name: "ルートを編集" })).toHaveAttribute(
      "href",
      "/routes/1/edit",
    );
    expect(screen.getByRole("link", { name: "詳細を編集" })).toHaveAttribute(
      "href",
      "/routes/1/details",
    );
    expect(screen.getByText("距離を表示できません。")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "ルートの地図" }),
    ).toBeInTheDocument();
    expect(renderMapView).toHaveBeenCalledWith(
      expect.objectContaining({
        initialCenter: route.points[0],
        path: null,
        fitToRoute: true,
        markers: [
          expect.objectContaining({ position: route.points[0], label: "S" }),
          expect.objectContaining({ position: route.points[1], label: "G" }),
        ],
      }),
    );
    expect(renderMapView.mock.lastCall?.[0]).not.toHaveProperty("onPointClick");
  });
  it("画像がないルートには画像欄を表示しない", () => {
    render(<RouteDetail route={route} />);
    expect(
      screen.queryByRole("list", { name: "ルート画像" }),
    ).not.toBeInTheDocument();
  });

  it("署名URLで画像を表示し、URLのない画像には案内を表示する", () => {
    const url = "https://storage.example.test/route.webp?token=signed";
    render(
      <RouteDetail
        route={{
          ...route,
          images: [
            { id: 1, sortOrder: 0, url },
            { id: 2, sortOrder: 1, url: null },
          ],
        }}
      />,
    );
    const gallery = within(screen.getByRole("list", { name: "ルート画像" }));
    expect(gallery.getByRole("img", { name: "ルート画像 1" })).toHaveAttribute(
      "src",
      url,
    );
    expect(gallery.getByText("画像を表示できません")).toBeVisible();
    expect(gallery.getAllByRole("listitem")).toHaveLength(2);
  });

  it("読み込み失敗で署名URLを更新し、更新後も失敗したら再取得を繰り返さない", () => {
    const expiredUrl = "https://storage.example.test/route.webp?token=expired";
    const freshUrl = "https://storage.example.test/route.webp?token=fresh";
    const refetch = vi.fn();
    const image = { id: 1, sortOrder: 0, url: expiredUrl };
    const routeWithImage = { ...route, images: [image] };
    useRouteImagesQuery.mockReturnValue({ data: { images: [image] }, refetch });
    const { rerender } = render(<RouteDetail route={routeWithImage} />);

    expect(useRouteImagesQuery).toHaveBeenCalledWith(route.id, {
      initialData: routeWithImage,
    });
    expect(refetch).not.toHaveBeenCalled();
    fireEvent.error(screen.getByRole("img", { name: "ルート画像 1" }));
    expect(refetch).toHaveBeenCalledExactlyOnceWith({ cancelRefetch: false });
    expect(screen.getByText("画像を表示できません")).toBeVisible();

    useRouteImagesQuery.mockReturnValue({
      data: { images: [{ ...image, url: freshUrl }] },
      refetch,
    });
    rerender(<RouteDetail route={routeWithImage} />);

    const updatedImage = screen.getByRole("img", { name: "ルート画像 1" });
    expect(updatedImage).toHaveAttribute("src", freshUrl);
    fireEvent.error(updatedImage);
    expect(refetch).toHaveBeenCalledOnce();
    expect(screen.getByText("画像を表示できません")).toBeVisible();
  });

  it("横長と縦長の枠の高さを揃え、縦長は全体を表示する", async () => {
    render(
      <RouteDetail
        route={{
          ...route,
          images: [
            {
              id: 1,
              sortOrder: 0,
              url: "https://storage.example.test/landscape.webp",
            },
            {
              id: 2,
              sortOrder: 1,
              url: "https://storage.example.test/portrait.webp",
            },
          ],
        }}
      />,
    );
    const landscape = screen.getByRole("img", { name: "ルート画像 1" });
    const portrait = screen.getByRole("img", { name: "ルート画像 2" });
    Object.defineProperties(portrait, {
      naturalWidth: { value: 800 },
      naturalHeight: { value: 1600 },
    });
    fireEvent.load(portrait);

    await waitFor(() => expect(portrait).toHaveClass("object-contain"));
    expect(landscape).toHaveClass("object-cover");
    expect(landscape.parentElement).toHaveStyle({ aspectRatio: "4 / 3" });
    expect(portrait.parentElement).toHaveStyle({ aspectRatio: "4 / 3" });
  });

  it("保存済みの距離とプロフィールから試算を表示する", () => {
    render(
      <RouteDetail
        route={{
          ...route,
          directionErrorCode: null,
          direction: {
            directionSource: "routes_api",
            encodedPolyline: "saved",
            distanceMeters: 5200,
            duration: "1800s",
            directionCalculatedAt: new Date(),
            directionPointsHash: "hash",
            path: [
              { lat: 35, lng: 135 },
              { lat: 36, lng: 136 },
            ],
          },
        }}
      />,
    );
    expect(screen.getByText("5.2")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("予想時間")).toBeInTheDocument();
    expect(screen.getByText("消費カロリー")).toBeInTheDocument();
    expect(renderMapView).toHaveBeenCalledWith(
      expect.objectContaining({ path: route.points }),
    );
  });
  it("経路取得に失敗したら警告を表示する", () => {
    render(
      <RouteDetail
        route={{
          ...route,
          direction: null,
          directionErrorCode: "INTERNAL_SERVER_ERROR",
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "スタート・ゴールのみ表示",
    );
    expect(renderMapView).toHaveBeenCalledWith(
      expect.objectContaining({
        path: null,
        markers: [
          expect.objectContaining({ label: "S" }),
          expect.objectContaining({ label: "G" }),
        ],
      }),
    );
  });
  it("利用上限時は経路線を描かず始終点と警告を表示する", () => {
    render(
      <RouteDetail
        route={{
          ...route,
          directionErrorCode: null,
          direction: {
            directionSource: "straight_line",
            encodedPolyline: null,
            distanceMeters: null,
            duration: null,
            directionCalculatedAt: new Date(),
            directionPointsHash: "hash",
            path: route.points,
          },
        }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("地点マーカーのみ表示");
    expect(renderMapView).toHaveBeenCalledWith(
      expect.objectContaining({
        path: null,
        markers: [
          expect.objectContaining({ position: route.points[0], label: "S" }),
          expect.objectContaining({ position: route.points[1], label: "G" }),
        ],
      }),
    );
    expect(screen.getByText("距離を表示できません。")).toBeInTheDocument();
  });
  it("地点も経路もない場合は既定の中心で地図だけを表示する", () => {
    render(<RouteDetail route={{ ...route, points: [] }} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(renderMapView).toHaveBeenCalledWith(
      expect.objectContaining({
        initialCenter: GOOGLE_MAP_DEFAULT_CENTER,
        path: null,
        markers: [],
      }),
    );
  });
  it("削除を通知し、削除中は編集とプレビューへの移動を抑止する", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<RouteDetail route={route} />);
    await user.click(screen.getByRole("button", { name: "削除する" }));
    expect(remove).toHaveBeenCalledOnce();
    deletionStatus.isDeleting = true;
    rerender(<RouteDetail route={route} />);
    expect(screen.getByRole("button", { name: "削除中..." })).toBeDisabled();
    for (const name of [
      "ルートを編集",
      "詳細を編集",
      "Street Viewで道を見る",
    ]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("aria-disabled", "true");
      expect(
        link.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true }),
        ),
      ).toBe(false);
    }
  });
});
