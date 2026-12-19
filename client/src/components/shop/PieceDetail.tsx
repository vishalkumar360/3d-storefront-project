import { usePhone } from "@/hooks/usePhone";
import { useBag } from "@/lib/bag";
import type { CatalogPiece } from "@/lib/catalog";
import { inchesNumber, money } from "@/lib/format";
import { publicAssetUrl } from "@/lib/publicAsset";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Kraft hang tag used for "Sold" and "On hold" in the UI. */
export function StatusTag({ status, className }: { status: CatalogPiece["status"]; className?: string }) {
  if (status === "available") return null;
  const sold = status === "sold";
  return (
    <span
      className={cn(
        "kraft relative inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-r-lg pl-7 pr-4 font-display text-[19px] italic leading-none",
        sold ? "font-semibold text-[color-mix(in_srgb,var(--rust)_72%,black)]" : "text-ink",
        className,
      )}
      style={{ clipPath: "polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)" }}
    >
      <span className="eyelet absolute left-[9px] top-1/2 -translate-y-1/2" style={{ width: 12, height: 12 }} />
      {sold ? "Sold" : "On hold"}
    </span>
  );
}

/** A woven size label, the way it is sewn into the collar. */
export function SizeLabel({ size }: { size: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="text-[16px] md:text-[18px] text-ink-soft">Size on tag</span>
      <span className="relative inline-flex h-10 min-w-12 items-center justify-center rounded-[4px] bg-paper px-3 text-[16px] md:text-[18px] font-semibold tracking-wide text-ink shadow-[0_1px_0_rgba(0,0,0,0.06),0_0_0_1px_rgba(30,29,27,0.12)]">
        <span className="pointer-events-none absolute inset-[3px] rounded-[2px] border border-dashed border-ink/25" />
        {size}
      </span>
    </span>
  );
}

export function Measurements({ piece, compact }: { piece: CatalogPiece; compact?: boolean }) {
  const list = piece.measurements ?? [];
  if (!list.length) return null;
  return (
    <dl className={cn("grid gap-x-4 gap-y-4", list.length >= 3 ? "grid-cols-3" : "grid-cols-2")}>
      {list.map(m => (
        <div key={m.label} className="min-w-0">
          <dd className={cn("num font-display", compact ? "text-[40px]" : "text-[44px]", "leading-none")}>
            {inchesNumber(m.inches)}
            <span className="ml-1 font-ui text-[16px] md:text-[18px] font-medium text-ink-soft">in</span>
          </dd>
          <dt className="mt-1.5 text-[16px] md:text-[18px] leading-snug text-ink-soft md:text-[18px]">{m.label}</dt>
        </div>
      ))}
    </dl>
  );
}

function BagAction({ piece, readOnly }: { piece: CatalogPiece; readOnly: boolean }) {
  const bag = useBag();
  const inBag = bag.has(piece.id);
  if (readOnly) {
    return <p className="text-center text-[16px] md:text-[18px] text-ink-soft">Preview only. The live catalog is unavailable, so orders are disabled.</p>;
  }
  if (piece.status === "sold") {
    return (
      <div className="flex min-h-14 items-center gap-4">
        <StatusTag status="sold" />
        <span className="text-[16px] md:text-[18px] text-ink-soft">This one found a home.</span>
      </div>
    );
  }
  if (piece.status === "reserved") {
    return (
      <div className="flex min-h-14 items-center gap-4">
        <StatusTag status="reserved" />
        <span className="text-[16px] md:text-[18px] leading-snug text-ink-soft">Someone is checking out with it. If it comes back, it hangs right here.</span>
      </div>
    );
  }
  if (inBag) {
    return (
      <div className="flex gap-2">
        <button type="button" className="btn btn-quiet flex-1 whitespace-nowrap !px-4" onClick={() => bag.remove(piece.id)}>
          <Check className="size-5" strokeWidth={2.2} /> In your bag
        </button>
        <button type="button" className="btn btn-ink flex-1 whitespace-nowrap !px-4" onClick={() => bag.setOpen(true)}>
          View bag
        </button>
      </div>
    );
  }
  return (
    <button type="button" className="btn btn-ink w-full" onClick={() => bag.add(piece.id)}>
      Add to bag
    </button>
  );
}

const shipLine = `Ships for ${money(brand.fulfilment.shipping.priceCents)} or pick up in ${brand.shop.city}`;

type DetailProps = {
  piece: CatalogPiece | null;
  onClose: () => void;
  onStep: (dir: 1 | -1) => void;
  /** still showroom: show the picture inside the panel area */
  showImage: boolean;
  readOnly?: boolean;
};

function useLastPiece(piece: CatalogPiece | null) {
  const last = useRef<CatalogPiece | null>(piece);
  if (piece) last.current = piece;
  return last.current;
}

export function PieceDetail({ piece, onClose, onStep, showImage, readOnly = false }: DetailProps) {
  const phone = usePhone();
  const shown = useLastPiece(piece);
  const open = !!piece;
  const [imgKey, setImgKey] = useState(0);
  useEffect(() => setImgKey(k => k + 1), [piece?.id]);

  if (!shown) return null;
  const p = shown;

  const image = showImage && (
    <div
      className={cn(
        "pointer-events-none fixed z-30 flex items-center justify-center transition-opacity duration-300",
        phone ? "inset-x-0 top-16 h-[38dvh]" : "inset-y-24 left-0 right-[480px]",
        open ? "opacity-100" : "opacity-0",
      )}
    >
      <img
        key={imgKey}
        src={publicAssetUrl(p.imageUrl)}
        alt={p.title}
        className="max-h-full max-w-[86%] animate-in fade-in zoom-in-95 object-contain drop-shadow-[0_24px_30px_rgba(30,29,27,0.28)] duration-500"
      />
    </div>
  );

  const head = (
    <>
      <h2 className={cn("font-display tracking-[-0.01em]", phone ? "text-[28px]" : "text-[36px]", "leading-[1.08]")}>{p.title}</h2>
      <p className="mt-1.5 font-display text-[20px] italic text-ink-soft">{p.era}</p>
    </>
  );

  if (phone) {
    return (
      <>
        {showImage && open && <div className="fixed inset-0 z-20 bg-ink/25" onClick={onClose} />}
        {image}
        <section
          data-ui
          role="dialog"
          aria-label={p.title}
          className={cn(
            "sheet fixed inset-x-0 bottom-0 z-40 flex max-h-[56dvh] flex-col rounded-t-[28px] pb-[max(12px,env(safe-area-inset-bottom))] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
            open ? "translate-y-0" : "translate-y-[105%]",
          )}
        >
          <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-ink/15" />
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{head}</div>
              <div className="num shrink-0 pt-0.5 font-display text-[40px] leading-none">{money(p.priceCents)}</div>
            </div>
            <div className="mt-4">
              <SizeLabel size={p.tagSize} />
            </div>
            <div className="mt-5">
              <Measurements piece={p} compact />
            </div>
            <p className="mt-5 font-display text-[19px] italic leading-snug">{p.condition}</p>
            <p className="mt-2 pb-2 text-[16px] md:text-[18px] text-ink-soft">{shipLine}</p>
          </div>
          <div className="flex gap-2 px-5 pt-3">
            <button type="button" className="btn btn-quiet h-14 w-14 shrink-0 !px-0" onClick={onClose} aria-label="Close">
              <X className="size-6" strokeWidth={1.8} />
            </button>
            <div className="min-w-0 flex-1">
              <BagAction piece={p} readOnly={readOnly} />
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      {showImage && open && <div className="fixed inset-0 z-20 bg-ink/25 backdrop-blur-[2px]" onClick={onClose} />}
      {image}
      {showImage && open && (
        <>
          <button type="button" aria-label="Previous piece" className="btn glass fixed left-6 top-1/2 z-30 h-14 w-14 -translate-y-1/2 !px-0" onClick={() => onStep(-1)}>
            <ChevronLeft className="size-6" />
          </button>
          <button type="button" aria-label="Next piece" className="btn glass fixed right-[484px] top-1/2 z-30 h-14 w-14 -translate-y-1/2 !px-0" onClick={() => onStep(1)}>
            <ChevronRight className="size-6" />
          </button>
        </>
      )}
      <section
        data-ui
        role="dialog"
        aria-label={p.title}
        className={cn(
          "sheet fixed top-24 right-5 bottom-28 z-40 flex w-[440px] flex-col rounded-[28px] transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]",
          open ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-[calc(100%+40px)] opacity-0",
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-8 pt-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">{head}</div>
            <button type="button" className="btn btn-quiet -mr-3 -mt-2 h-14 w-14 shrink-0 !px-0" onClick={onClose} aria-label="Close">
              <X className="size-6" strokeWidth={1.8} />
            </button>
          </div>
          <div className="num mt-5 font-display text-[48px] leading-none">{money(p.priceCents)}</div>
          <div className="mt-6">
            <SizeLabel size={p.tagSize} />
          </div>
          <div className="mt-7">
            <Measurements piece={p} />
          </div>
          <p className="mt-7 font-display text-[21px] italic leading-snug">{p.condition}</p>
        </div>
        <div className="px-8 pt-4 pb-7">
          <BagAction piece={p} readOnly={readOnly} />
          <p className="mt-3 text-center text-[16px] md:text-[18px] text-ink-soft">{shipLine}</p>
        </div>
      </section>
    </>
  );
}
