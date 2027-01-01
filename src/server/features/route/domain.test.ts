import { describe, expect, it } from "vitest";

import { canViewRoute, classifyRouteDistance } from "./domain";

describe("classifyRouteDistance", () => {
  it.each([
    [4_999, "short"],
    [5_000, "middle"],
    [9_999, "middle"],
    [10_000, "long"],
    [19_999, "long"],
    [20_000, "extra_long"],
  ])("%i m を %s に区分する", (distanceMeters, category) => {
    expect(classifyRouteDistance(distanceMeters)).toBe(category);
  });
});

describe("canViewRoute", () => {
  const route = { createdById: "owner" };

  it("所有者の閲覧を許可する", () => {
    expect(canViewRoute(route, "owner")).toBe(true);
  });

  it.each(["other-user", null, undefined])(
    "所有者以外の閲覧を拒否する (%s)",
    (userId) => {
      expect(canViewRoute(route, userId)).toBe(false);
    },
  );
});
