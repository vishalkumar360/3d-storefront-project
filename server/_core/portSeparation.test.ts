import { describe, expect, it } from "vitest";
import { getPortAccess } from "./portSeparation";

describe("separate local shop and admin ports", () => {
  it("keeps admin pages and APIs off the customer port", () => {
    expect(getPortAccess(4000, "/", 4000, 4001)).toBe("allow");
    expect(getPortAccess(4000, "/api/trpc/shop.catalog", 4000, 4001)).toBe("allow");
    expect(getPortAccess(4000, "/admin", 4000, 4001)).toBe("not-found");
    expect(getPortAccess(4000, "/api/trpc/admin.pieces", 4000, 4001)).toBe("not-found");
    expect(getPortAccess(4000, "/api/local-admin/login", 4000, 4001)).toBe("not-found");
  });

  it("keeps the admin app on its own port and sends shop pages to the shop port", () => {
    expect(getPortAccess(4001, "/admin", 4000, 4001)).toBe("allow");
    expect(getPortAccess(4001, "/api/trpc/admin.pieces", 4000, 4001)).toBe("allow");
    expect(getPortAccess(4001, "/", 4000, 4001)).toBe("redirect-to-shop");
    expect(getPortAccess(4001, "/checkout", 4000, 4001)).toBe("redirect-to-shop");
  });
});
