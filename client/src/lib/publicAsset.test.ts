import { describe, expect, it } from "vitest";
import { publicAssetUrl } from "./publicAsset";

describe("public asset URLs", () => {
  it("adds a GitHub Pages project base to root-relative assets", () => {
    expect(
      publicAssetUrl("/scene/poster.webp", "/3d-storefront-project/")
    ).toBe("/3d-storefront-project/scene/poster.webp");
  });

  it("leaves external URLs unchanged", () => {
    expect(
      publicAssetUrl(
        "https://example.com/image.webp",
        "/3d-storefront-project/"
      )
    ).toBe("https://example.com/image.webp");
  });
});
