import { BagDrawer } from "@/components/shop/BagDrawer";
import { FocusArrows, HoverLabel } from "@/components/shop/Overlays";
import { PieceDetail } from "@/components/shop/PieceDetail";
import { StillShowroom } from "@/components/shop/StillShowroom";
import { TopBar } from "@/components/shop/TopBar";
import { ContactButtons, VisitPanel } from "@/components/shop/VisitPanel";
import { WallNav } from "@/components/shop/WallNav";
import { useBag } from "@/lib/bag";
import { useCatalog } from "@/lib/catalog";
import { stillReason } from "@/lib/effect";
import { money } from "@/lib/format";
import { publicAssetUrl } from "@/lib/publicAsset";
import { railCommands, showroom, useShowroom } from "@/scene/store";
import { brand, type WallId } from "@shared/brand.config";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";

const Showroom3D = lazy(() => import("@/scene/Showroom3D"));

export default function Home() {
  const { byWall, byId, isLoading, isError, data, pieces, usingPreviewCatalog } = useCatalog();
  const bag = useBag();
  const mode = useShowroom(s => s.mode);
  const wall = useShowroom(s => s.wall);
  const focusedId = useShowroom(s => s.focusedId);
  const [visit, setVisit] = useState(false);
  const [allow3d] = useState(() => stillReason() === null);

  useEffect(() => {
    if (!allow3d) showroom.set({ mode: "still" });
  }, [allow3d]);

  // the 3D room gets a fair chance to load; after that the still showroom takes over
  useEffect(() => {
    if (mode !== "poster") return;
    const t = setTimeout(() => {
      if (showroom.get().mode === "poster") showroom.set({ mode: "still" });
    }, 25_000);
    return () => clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    if (isError && !data) showroom.set({ mode: "still" });
  }, [isError, data]);

  const setWall = useCallback((id: WallId) => {
    showroom.set({ wall: id, focusedId: null, focusRect: null, hover: null });
  }, []);

  const wallStep = useCallback(
    (dir: 1 | -1) => {
      const i = brand.walls.findIndex(w => w.id === showroom.get().wall);
      const next = brand.walls[i + dir];
      if (next) setWall(next.id);
    },
    [setWall],
  );

  const open = useCallback(
    (id: number) => {
      const p = byId.get(id);
      if (!p) return;
      showroom.set({ wall: p.wall as WallId, focusedId: id, hover: null, focusRect: null });
    },
    [byId],
  );

  const close = useCallback(() => showroom.set({ focusedId: null, focusRect: null }), []);

  const neighbour = useCallback(
    (dir: 1 | -1) => {
      const st = showroom.get();
      if (st.focusedId === null) return;
      const list = byWall[st.wall] ?? [];
      const i = list.findIndex(p => p.id === st.focusedId);
      if (i < 0 || list.length < 2) return;
      const next = list[(i + dir + list.length) % list.length];
      showroom.set({ focusedId: next.id, focusRect: null });
    },
    [byWall],
  );

  // keyboard: Esc closes, arrows move between pieces / along the rail / between walls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (bag.open || visit) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const st = showroom.get();
      if (e.key === "Escape" && st.focusedId !== null) {
        close();
        return;
      }
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const dir = e.key === "ArrowRight" ? 1 : -1;
      e.preventDefault();
      if (st.focusedId !== null) neighbour(dir);
      else if (st.wall === "jackets") railCommands.nudge(dir);
      else wallStep(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bag.open, visit, close, neighbour, wallStep]);

  const focused = focusedId !== null ? (byId.get(focusedId) ?? null) : null;
  const still = mode === "still";
  const ready = !!data || usingPreviewCatalog;
  const empty = ready && pieces.length === 0;

  return (
    <main className="fixed inset-0 overflow-hidden bg-plaster text-ink">
      {!still && (
        <picture className="pointer-events-none absolute inset-0">
          <source media="(max-width: 767px)" srcSet={publicAssetUrl(brand.scene.poster.mobile)} />
          <img src={publicAssetUrl(brand.scene.poster.desktop)} alt="" className="h-full w-full object-cover" fetchPriority="high" />
        </picture>
      )}

      {allow3d && !still && ready && !empty && (
        <Suspense fallback={null}>
          <Showroom3D byWall={byWall} onNeighbour={neighbour} onWallStep={wallStep} />
        </Suspense>
      )}

      {still && ready && !empty && <StillShowroom byWall={byWall} onOpen={open} onWallStep={wallStep} />}

      {empty && (
        <div className="absolute inset-0 grid place-items-center px-6">
          <div className="sheet w-full max-w-md rounded-[28px] p-7">
            <p className="font-display text-[30px] leading-tight">The rail is being restocked.</p>
            <p className="mt-2 text-ink-soft">Message us and we'll tell you what just came in.</p>
            <div className="mt-5">
              <ContactButtons />
            </div>
          </div>
        </div>
      )}

      {usingPreviewCatalog && (
        <p role="status" className="glass fixed inset-x-4 top-[76px] z-30 mx-auto w-fit rounded-full px-4 py-2 text-center text-sm text-ink-soft">
          Sample preview · live catalog unavailable; checkout is disabled
        </p>
      )}

      {/* the whole stock as a plain list for screen readers and keyboard users */}
      <nav aria-label="All pieces" className="sr-only">
        {brand.walls.map(w => (
          <div key={w.id}>
            <h2>{w.label}</h2>
            <ul>
              {(byWall[w.id] ?? []).map(p => (
                <li key={p.id}>
                  <button type="button" onClick={() => open(p.id)}>
                    {p.title}, {p.era}, {p.status === "available" ? money(p.priceCents) : p.status === "sold" ? "sold" : "on hold"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <TopBar onVisit={() => setVisit(true)} markOnly={wall === "jackets"} showBag={!usingPreviewCatalog} />
      <HoverLabel byId={byId} />
      <FocusArrows onStep={neighbour} />
      <PieceDetail piece={focused} onClose={close} onStep={neighbour} showImage={still} readOnly={usingPreviewCatalog} />
      <div className={focused ? "pointer-events-none opacity-0 transition-opacity duration-300" : "transition-opacity duration-300"}>
        <WallNav wall={wall} onWall={setWall} />
      </div>
      {!usingPreviewCatalog && <BagDrawer />}
      <VisitPanel open={visit} onClose={() => setVisit(false)} />
      {isLoading && <span className="sr-only">Loading the rail</span>}
    </main>
  );
}
