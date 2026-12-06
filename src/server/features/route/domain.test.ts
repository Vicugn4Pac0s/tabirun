import { describe, expect, it } from "vitest";

import { canViewRoute } from "./domain";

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
