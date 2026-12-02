import { describe, vi } from "vitest";
import {
  describeRouteIdPageCases,
  editableRoutePage,
  installRoutePageDefaults,
} from "../routePage.test-helpers";
import RouteDetailsPage from "./page";

const { screenSpy } = vi.hoisted(() => ({
  screenSpy: vi.fn(),
}));
vi.mock("~/frontend/features/route/screens/RouteDetailEdit", () => ({
  RouteDetailEdit: ({ route }: { route: { title: string } }) => {
    screenSpy(route);
    return <h1>{route.title}</h1>;
  },
}));

describe("RouteDetailsPage", () => {
  installRoutePageDefaults(editableRoutePage);
  describeRouteIdPageCases({
    openPage: (id = "1") =>
      RouteDetailsPage({ params: Promise.resolve({ id }) }),
    screenSpy,
    route: editableRoutePage,
  });
});
