import { useBag } from "@/lib/bag";
import { publicAssetUrl } from "@/lib/publicAsset";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

export function BagButton({ className }: { className?: string }) {
  const bag = useBag();
  const [tick, setTick] = useState(false);
  useEffect(() => {
    if (!bag.pulse) return;
    setTick(true);
    const t = setTimeout(() => setTick(false), 520);
    return () => clearTimeout(t);
  }, [bag.pulse]);
  const n = bag.ids.length;
  return (
    <button
      type="button"
      onClick={() => bag.setOpen(true)}
      className={cn("btn glass h-14 !px-5 text-ink transition-transform", tick && "scale-[1.08]", className)}
      aria-label={n ? `Bag, ${n} ${n === 1 ? "piece" : "pieces"}` : "Bag, empty"}
    >
      <ShoppingBag className="size-[22px]" strokeWidth={1.8} />
      <span className="hidden sm:inline">Bag</span>
      {n > 0 && (
        <span className="num grid h-7 min-w-7 place-items-center rounded-full bg-rust px-2 text-[16px] font-semibold text-paper">{n}</span>
      )}
    </button>
  );
}

export function TopBar({ onVisit, markOnly, showBag = true }: { onVisit: () => void; markOnly: boolean; showBag?: boolean }) {
  return (
    <header data-ui className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3 md:p-5">
      <Link href="/" className="pointer-events-auto flex h-14 items-center rounded-full px-2" aria-label={brand.name}>
        <img
          src={publicAssetUrl(markOnly ? brand.logo.mark : brand.logo.wordmark)}
          alt={brand.name}
          className={cn("transition-all duration-500", markOnly ? "h-12 w-12" : "h-8 w-auto md:h-9")}
          draggable={false}
        />
      </Link>
      <div className="pointer-events-auto flex items-center gap-2">
        <button type="button" onClick={onVisit} className="btn glass h-14 !px-5 text-ink">
          Visit
        </button>
        {showBag && <BagButton />}
      </div>
    </header>
  );
}
