import { describe, expect, it } from "vitest";
import { brand } from "@shared/brand.config";
import { previewCatalog } from "./catalog";

describe("preview catalog", () => {
  it("keeps every bundled garment available for the showroom when the API is unavailable", () => {
    expect(previewCatalog.map(piece => piece.imageUrl)).toEqual(brand.pieces.map(piece => piece.image));
    expect(new Set(previewCatalog.map(piece => piece.id)).size).toBe(brand.pieces.length);
  });
});
