import { describe, expect, it } from "vitest";
import { activeHref, ADMIN_NAV, SUPPLIER_NAV } from "@/constants/navigation";
import { ApiError, errorMessage, toQuery } from "@/services/api-client";
import { initials, plural } from "@/utils/format";
import { descendantsOf, toCategoryTree } from "@/features/admin/utils/categoryTree";

describe("format helpers", () => {
  it("pluralises", () => {
    expect(plural(1, "item")).toBe("1 item");
    expect(plural(3, "item")).toBe("3 items");
    expect(plural(2, "subcategory", "subcategories")).toBe("2 subcategories");
  });

  it("builds initials from a name, falling back to the email", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("  cher  ")).toBe("C");
    expect(initials(null, "buyer@example.com")).toBe("B");
    expect(initials()).toBe("?");
  });
});

describe("activeHref", () => {
  it("picks the most specific nav item", () => {
    expect(activeHref(SUPPLIER_NAV, "/supplier/products/new")).toBe("/supplier/products/new");
    expect(activeHref(SUPPLIER_NAV, "/supplier/products/abc/edit")).toBe("/supplier/products");
    expect(activeHref(SUPPLIER_NAV, "/supplier/orders/123")).toBe("/supplier/orders");
    expect(activeHref(SUPPLIER_NAV, "/supplier")).toBe("/supplier");
    expect(activeHref(ADMIN_NAV, "/admin/audit-logs")).toBe("/admin/audit-logs");
  });

  it("returns null outside the area", () => {
    expect(activeHref(ADMIN_NAV, "/products")).toBeNull();
    expect(activeHref(ADMIN_NAV, "/administrator")).toBeNull();
    expect(activeHref(ADMIN_NAV, null)).toBeNull();
  });
});

describe("api client helpers", () => {
  it("drops empty query params", () => {
    expect(toQuery({ page: 2, status: "", search: undefined, flagged: false })).toBe("?page=2&flagged=false");
    expect(toQuery({ status: "" })).toBe("");
  });

  it("explains errors in plain words", () => {
    expect(errorMessage(new ApiError("Order not found", 404, "NOT_FOUND"))).toBe("Order not found");
    expect(
      errorMessage(new ApiError("Not enough stock.", 409, "INSUFFICIENT_STOCK", [{ field: "x", message: "Mug: 2 left" }])),
    ).toBe("Not enough stock. Mug: 2 left");
    expect(errorMessage(new TypeError("fetch failed"))).toMatch(/can't reach the server/i);
    expect(errorMessage(undefined, "Fallback")).toBe("Fallback");
  });

  it("explains errors in Arabic when the page is Arabic", () => {
    document.cookie = "locale=ar; path=/";
    expect(errorMessage(new ApiError("Order not found", 404, "NOT_FOUND"))).toBe("الطلب غير موجود");
    // Unknown server text falls back to a message for its error code.
    expect(errorMessage(new ApiError("Some new backend sentence", 404, "NOT_FOUND"))).not.toMatch(/[A-Za-z]/);
  });
});

describe("category tree", () => {
  const row = (id: string, name: string, parentId: string | null) => ({ id, name, slug: id, parentId, productCount: 0, childCount: 0 });
  const tree = toCategoryTree([
    row("b", "Books", null),
    row("e", "Electronics", null),
    row("p", "Phones", "e"),
    row("c", "Cases", "p"),
    row("a", "Audio", "e"),
  ]);

  it("orders parents before children, siblings alphabetically", () => {
    expect(tree.map((r) => `${r.depth}:${r.name}`)).toEqual(["0:Books", "0:Electronics", "1:Audio", "1:Phones", "2:Cases"]);
  });

  it("finds a category and everything below it", () => {
    expect([...descendantsOf(tree, "e")].sort()).toEqual(["a", "c", "e", "p"]);
    expect([...descendantsOf(tree, "b")]).toEqual(["b"]);
  });
});
