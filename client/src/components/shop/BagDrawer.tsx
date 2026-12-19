import { useBag } from "@/lib/bag";
import { useCatalog } from "@/lib/catalog";
import { money } from "@/lib/format";
import { brand } from "@shared/brand.config";
import { useLocation } from "wouter";
import { Drawer } from "./Drawer";
import { StatusTag } from "./PieceDetail";

export function BagDrawer() {
  const bag = useBag();
  const { byId, isLoading } = useCatalog();
  const [, go] = useLocation();
  const items = bag.ids.map(id => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p);
  const ready = items.filter(p => p.status === "available");
  const gone = items.filter(p => p.status !== "available");
  const subtotal = ready.reduce((s, p) => s + p.priceCents, 0);
  const n = ready.length;

  return (
    <Drawer
      open={bag.open}
      onClose={() => bag.setOpen(false)}
      label="Bag"
      title="Your bag"
      footer={
        items.length > 0 ? (
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-[18px]">Subtotal</span>
              <span className="num font-display text-[40px] leading-none">{money(subtotal)}</span>
            </div>
            <p className="mt-2 text-[16px] md:text-[18px] text-ink-soft">
              Shipping {money(brand.fulfilment.shipping.priceCents)} flat, or pick up free in {brand.shop.city}.
            </p>
            <button
              type="button"
              className="btn btn-ink mt-4 w-full"
              disabled={!n}
              onClick={() => {
                bag.setOpen(false);
                go("/checkout");
              }}
            >
              Check out {n > 0 && `· ${n} ${n === 1 ? "piece" : "pieces"}`}
            </button>
          </div>
        ) : null
      }
    >
      {!items.length && !isLoading && (
        <div className="flex flex-col items-start gap-5 pt-4">
          <p className="font-display text-[22px] italic text-ink-soft">Nothing in here yet.</p>
          <button type="button" className="btn btn-quiet" onClick={() => bag.setOpen(false)}>
            Back to the rail
          </button>
        </div>
      )}
      <ul className="divide-y divide-ink/10">
        {[...ready, ...gone].map(p => {
          const out = p.status !== "available";
          return (
            <li key={p.id} className="flex items-center gap-4 py-4">
              <div className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-plaster">
                <img src={p.imageUrl} alt="" className={out ? "h-[88%] w-[88%] object-contain opacity-50 grayscale" : "h-[88%] w-[88%] object-contain"} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[18px] font-medium">{p.title}</div>
                <div className="text-[16px] md:text-[18px] text-ink-soft">
                  {p.era} · Tag {p.tagSize}
                </div>
                {out ? (
                  <div className="mt-2 flex items-center gap-3">
                    <StatusTag status={p.status} />
                  </div>
                ) : (
                  <div className="num mt-1 text-[18px] font-semibold">{money(p.priceCents)}</div>
                )}
              </div>
              <button type="button" className="btn btn-quiet h-14 shrink-0 !px-4 text-[16px] md:text-[18px]" onClick={() => bag.remove(p.id)}>
                Remove
              </button>
            </li>
          );
        })}
      </ul>
      {gone.length > 0 && (
        <p className="mt-2 text-[16px] md:text-[18px] text-ink-soft">
          {gone.length === 1 ? "One piece" : "Some pieces"} went to someone else first. One of one, so it can't be restocked.
        </p>
      )}
    </Drawer>
  );
}
