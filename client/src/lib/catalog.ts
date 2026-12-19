import { trpc } from "@/lib/trpc";
import { publicAssetUrl } from "@/lib/publicAsset";
import { brand, type WallId } from "@shared/brand.config";
import type { inferRouterOutputs } from "@trpc/server";
import { useMemo } from "react";
import type { AppRouter } from "../../../server/routers";

export type RouterOutputs = inferRouterOutputs<AppRouter>;
export type CatalogPiece = RouterOutputs["shop"]["catalog"][number];
export type PublicOrder = RouterOutputs["order"]["byToken"];

const staticPreview = import.meta.env.BASE_URL !== "/";

export const previewCatalog: CatalogPiece[] = brand.pieces.map((piece, index) => ({
  id: index + 1,
  slug: piece.slug,
  wall: piece.wall,
  title: piece.title,
  era: piece.era,
  tagSize: piece.tagSize,
  measurements: piece.measurements,
  condition: piece.condition,
  priceCents: Math.round(piece.price * 100),
  imageUrl: piece.image,
  imageKind: "cutout",
  scale: piece.scale ?? 1,
  hangAt: piece.hangAt ?? 0,
  status: piece.status ?? "available",
  sortOrder: index + 1,
}));

export function useCatalog() {
  const q = trpc.shop.catalog.useQuery(undefined, { enabled: !staticPreview, staleTime: 30_000, refetchOnWindowFocus: true });
  const usingPreviewCatalog = staticPreview || (q.isError && !q.data);
  const pieces = q.data ?? (usingPreviewCatalog ? previewCatalog : []);
  const byWall = useMemo(() => {
    const m: Record<WallId, CatalogPiece[]> = { jackets: [], knits: [], "hats-bags": [], boots: [] };
    for (const p of pieces) m[p.wall as WallId]?.push(p);
    for (const k of Object.keys(m) as WallId[]) m[k].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return m;
  }, [pieces]);
  const byId = useMemo(() => new Map(pieces.map(p => [p.id, p])), [pieces]);
  return { ...q, pieces, byWall, byId, usingPreviewCatalog };
}

/** Phones get the half-size copy of a scene picture (`-sm.webp`) when one exists. */
export function sceneImage(url: string, small: boolean) {
  const image = small && url.startsWith("/scene/pieces/") && url.endsWith(".webp") ? url.replace(/\.webp$/, "-sm.webp") : url;
  return publicAssetUrl(image);
}
