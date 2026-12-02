import { describe, expect, it, vi } from "vitest";
import {
  completedRoutePage,
  describeRouteIdPageCases,
  getById,
  installRoutePageDefaults,
  notFound,
  redirect,
} from "../routePage.test-helpers";
import RoutePreviewPage from "./page";

const { screenSpy } = vi.hoisted(() => ({
  screenSpy: vi.fn(),
}));
vi.mock("~/frontend/features/route/screens/RoutePreviewMap", () => ({
  RoutePreviewMap: ({ route }: { route: { title: string } }) => {
    screenSpy(route);
    return <h1>{route.title}</h1>;
  },
}));

const openPage = (id = "1") =>
  RoutePreviewPage({ params: Promise.resolve({ id }) });

describe("RoutePreviewPage", () => {
  installRoutePageDefaults(completedRoutePage);
  describeRouteIdPageCases({
    openPage,
    screenSpy,
    route: completedRoutePage,
  });

  it("下書きは閲覧せず詳細入力へ移す", async () => {
    getById.mockResolvedValue({
      id: 7,
      title: "下書き",
      status: "draft",
      points: completedRoutePage.points,
    });
    await expect(openPage("7")).rejects.toThrow("REDIRECT:/routes/7/details");
    expect(redirect).toHaveBeenCalledWith("/routes/7/details");
    expect(screenSpy).not.toHaveBeenCalled();
    expect(notFound).not.toHaveBeenCalled();
  });
});
