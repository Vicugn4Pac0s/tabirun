import { describe, vi } from "vitest";
import {
  describeRouteIdPageCases,
  editableRoutePage,
  installRoutePageDefaults,
} from "../routePage.test-helpers";
import RouteEditPage from "./page";

const { screenSpy } = vi.hoisted(() => ({
  screenSpy: vi.fn(),
}));
vi.mock("~/frontend/features/route/screens/RouteEditMap", () => ({
  RouteEditMap: ({ route }: { route: { title: string } }) => {
    screenSpy(route);
    return <h1>{route.title}</h1>;
  },
}));

describe("RouteEditPage", () => {
  installRoutePageDefaults(editableRoutePage);
  describeRouteIdPageCases({
    openPage: (id = "1") => RouteEditPage({ params: Promise.resolve({ id }) }),
    screenSpy,
    route: editableRoutePage,
  });
});
