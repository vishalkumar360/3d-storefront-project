import { AddressFields, checkAddress, cleanAddress, DeliveryChoice, emptyAddress, type AddressValues, type Errors } from "@/components/shop/OrderForm";
import { Drawer } from "@/components/shop/Drawer";
import { KraftTag, PageShell } from "@/components/shop/PageShell";
import { ContactButtons, contactLinks } from "@/components/shop/VisitPanel";
import { type PublicOrder } from "@/lib/catalog";
import { money, money2, stamp } from "@/lib/format";
import { paymentLine, STATUS_LABEL, STEPS, stepTime, trackingHref, type Fulfilment, type OrderStatus } from "@/lib/orders";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { toast } from "sonner";

function useJustPlaced(token: string) {
  return useMemo(() => {
    try {
      const hit = sessionStorage.getItem("lt-just-placed") === token;
      if (hit) sessionStorage.removeItem("lt-just-placed");
      return hit;
    } catch {
      return false;
    }
  }, [token]);
}

/** The order's steps as tags hanging on a brass rail; the newest one swings. */
function TagRail({ order, fresh }: { order: PublicOrder; fresh: boolean }) {
  const steps = STEPS[order.fulfilment as Fulfilment];
  const status = order.status as OrderStatus;
  const reached = status === "cancelled" ? -1 : steps.indexOf(status);
  const cancelled = status === "cancelled";
  return (
    <div className="relative">
      <div className={cn(cancelled && "opacity-35")}>
      {/* desktop: horizontal rail */}
      <div className="relative hidden md:block">
        <div className="rail-line mx-2" />
        <ol className="grid gap-6" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => (
            <Tag key={s} label={STATUS_LABEL[s]} at={stepTime(order, s)} done={!cancelled && i <= reached} current={!cancelled && i === reached} drop={fresh && i === 0} />
          ))}
        </ol>
      </div>
      {/* phone: the rail runs down the left */}
      <ol className="relative space-y-3 pl-7 md:hidden">
        <span aria-hidden className="rail-line absolute top-0 bottom-0 left-[7px] !h-auto w-[3px]" />
        {steps.map((s, i) => {
          const done = !cancelled && i <= reached;
          const at = stepTime(order, s);
          return (
            <li key={s} className="relative">
              <span aria-hidden className={cn("absolute top-1/2 -left-7 h-[2px] w-6 -translate-y-1/2", done ? "bg-ink/35" : "bg-ink/12")} />
              <div
                className={cn(
                  "flex min-h-[64px] items-center justify-between gap-3 rounded-[18px] px-5 py-3",
                  done ? "kraft shadow-[0_10px_22px_-16px_rgba(30,29,27,.6)]" : "border border-dashed border-ink/20 text-ink/45",
                  fresh && i === 0 && "tag-drop",
                )}
              >
                <span className="text-[18px] font-semibold">{STATUS_LABEL[s]}</span>
                <span className="num text-[16px]">{done && at ? stamp(at) : ""}</span>
              </div>
            </li>
          );
        })}
      </ol>
      </div>
      {cancelled && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="stamp-land rounded-[14px] border-[3px] border-rust bg-plaster px-5 py-3 text-center md:px-7 text-rust shadow-[0_0_0_8px_var(--plaster)]" style={{ transform: "rotate(-8deg)" }}>
            <div className="font-display text-[34px] leading-none tracking-wide whitespace-nowrap uppercase md:text-[44px]">Cancelled</div>
            {order.cancelledAt && <div className="num mt-1 text-[16px] font-semibold">{stamp(order.cancelledAt)}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function Tag({ label, at, done, current, drop }: { label: string; at: Date | string | null; done: boolean; current: boolean; drop: boolean }) {
  return (
    <li className="flex flex-col items-center">
      <span aria-hidden className={cn("h-7 w-[2px]", done ? "bg-ink/35" : "bg-ink/12")} />
      <div
        className={cn(
          "relative w-full max-w-[220px] rounded-[18px] px-4 pt-7 pb-4 text-center",
          done ? "kraft shadow-[0_16px_28px_-18px_rgba(30,29,27,.6)]" : "border border-dashed border-ink/20 text-ink/45",
          drop ? "tag-drop" : current && "tag-sway",
        )}
      >
        <span aria-hidden className={cn("eyelet absolute top-2.5 left-1/2 -translate-x-1/2", !done && "opacity-40")} />
        <div className="text-[18px] font-semibold">{label}</div>
        <div className="num mt-1 min-h-[24px] text-[16px]">{done && at ? stamp(at) : ""}</div>
      </div>
    </li>
  );
}

function ChangeDelivery({ order, open, onClose, onSaved }: { order: PublicOrder; open: boolean; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const [how, setHow] = useState<Fulfilment>(order.fulfilment as Fulfilment);
  const [addr, setAddr] = useState<AddressValues>(emptyAddress);
  const [errors, setErrors] = useState<Errors>({});
  const update = trpc.order.update.useMutation();
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (!open) return;
    setHow(order.fulfilment as Fulfilment);
    setAddr({
      address1: order.address1 ?? "",
      address2: order.address2 ?? "",
      city: order.city ?? "",
      state: order.state ?? "",
      zip: order.zip ?? "",
    });
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const save = () => {
    const e = how === "ship" ? checkAddress(addr) : {};
    setErrors(e);
    if (Object.keys(e).length) return;
    update.mutate(
      { token: order.token, fulfilment: how, ...(how === "ship" ? cleanAddress(addr) : {}) },
      {
        onSuccess: async () => {
          setSettling(true);
          await onSaved();
          setSettling(false);
          toast.success("Delivery updated");
          onClose();
        },
        onError: err => toast.error(err.message),
      },
    );
  };
  return (
    <Drawer
      open={open}
      onClose={onClose}
      label="Change delivery"
      title="Change delivery"
      footer={
        <button type="button" className="btn btn-ink w-full" onClick={save} disabled={update.isPending || settling}>
          {update.isPending || settling ? "Saving…" : "Save"}
        </button>
      }
    >
      <div className="space-y-8 pt-2">
        <DeliveryChoice value={how} onChange={setHow} stacked />
        {how === "ship" && <AddressFields value={addr} onChange={setAddr} errors={errors} />}
      </div>
    </Drawer>
  );
}

function CancelOrder({ order, open, onClose, onDone }: { order: PublicOrder; open: boolean; onClose: () => void; onDone: () => Promise<unknown> }) {
  const cancel = trpc.order.cancel.useMutation();
  const [settling, setSettling] = useState(false);
  return (
    <Drawer open={open} onClose={onClose} label="Cancel order" title="Cancel this order?">
      <p className="pt-1 text-[18px] leading-relaxed text-ink-soft">
        {order.items.length === 1 ? "The piece goes" : "The pieces go"} back on the wall for someone else.
      </p>
      <div className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          className="btn w-full bg-rust text-paper hover:bg-[color-mix(in_srgb,var(--rust)_88%,black)]"
          disabled={cancel.isPending || settling}
          onClick={() =>
            cancel.mutate(
              { token: order.token },
              {
                onSuccess: async () => {
                  setSettling(true);
                  await onDone();
                  setSettling(false);
                  onClose();
                },
                onError: err => toast.error(err.message),
              },
            )
          }
        >
          {cancel.isPending || settling ? "Cancelling…" : "Yes, cancel the order"}
        </button>
        <button type="button" className="btn btn-quiet w-full" onClick={onClose}>
          Keep it
        </button>
      </div>
    </Drawer>
  );
}

function Delivery({ order }: { order: PublicOrder }) {
  const status = order.status as OrderStatus;
  if (order.fulfilment === "ship") {
    const href = trackingHref(order.trackingNumber);
    return (
      <div>
        <h2 className="font-display text-[28px] md:text-[32px]">Shipping to</h2>
        <p className="mt-3 text-[18px] leading-relaxed">
          {order.name}
          <br />
          {order.address1}
          {order.address2 ? `, ${order.address2}` : ""}
          <br />
          {order.city}, {order.state} {order.zip}
        </p>
        {status === "shipped" && order.trackingNumber ? (
          <div className="mt-6">
            <div className="text-[16px] text-ink-soft md:text-[18px]">{brand.fulfilment.shipping.carrier} tracking</div>
            <div className="num mt-1 text-[20px] font-semibold tracking-wide break-all select-all">{order.trackingNumber}</div>
            {href && (
              <a href={href} target="_blank" rel="noreferrer" className="btn btn-ink mt-4">
                Track the package
              </a>
            )}
          </div>
        ) : (
          status !== "cancelled" && <p className="mt-3 text-[16px] text-ink-soft md:text-[18px]">{brand.fulfilment.shipping.detail}</p>
        )}
      </div>
    );
  }
  return (
    <div>
      <h2 className="font-display text-[28px] md:text-[32px]">Pick up at</h2>
      <p className="mt-3 text-[18px] leading-relaxed">
        {brand.name}
        <br />
        {brand.shop.street}
        <br />
        {brand.shop.city}, {brand.shop.state} {brand.shop.zip}
      </p>
      {status !== "picked_up" && status !== "cancelled" && (
        <>
          <dl className="mt-4 grid max-w-[340px] grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[16px] md:text-[18px]">
            {brand.shop.hours.map(h => (
              <div key={h.days} className="contents">
                <dt className="text-ink-soft">{h.days}</dt>
                <dd>{h.time}</dd>
              </div>
            ))}
          </dl>
          <a href={contactLinks().map} target="_blank" rel="noreferrer" className="btn btn-quiet mt-5">
            Directions
          </a>
        </>
      )}
    </div>
  );
}

export default function OrderStatus() {
  const { token = "" } = useParams<{ token: string }>();
  const fresh = useJustPlaced(token);
  const q = trpc.order.byToken.useQuery(
    { token },
    {
      enabled: token.length >= 10,
      refetchInterval: 20_000,
      refetchOnWindowFocus: true,
      retry: (n, err) => err.data?.code !== "NOT_FOUND" && n < 2,
    },
  );
  const [changing, setChanging] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const order = q.data;

  useEffect(() => {
    document.title = order ? `${order.number} · ${brand.name}` : `Your order · ${brand.name}`;
  }, [order?.number]);

  const missing = token.length < 10 || q.error?.data?.code === "NOT_FOUND";
  if (missing || (q.isError && !order)) {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          <h1 className="font-display text-[44px] leading-[1.04] md:text-[68px]">
            {missing ? "We can't find that order." : "We can't load your order right now."}
          </h1>
          <p className="max-w-[40ch] text-[18px] text-ink-soft">Check the link, or message us and we'll look it up.</p>
          <div className="w-full max-w-[420px]">
            <ContactButtons text={`Hi ${brand.shortName}! I can't open my order page.`} />
          </div>
          <Link href="/" className="btn btn-ink">
            Back to the showroom
          </Link>
        </section>
      </PageShell>
    );
  }

  if (!order) {
    return (
      <PageShell>
        <div className="pt-16" aria-busy>
          <div className="h-10 w-40 rounded-full bg-ink/6" />
          <div className="mt-6 h-20 w-[min(560px,90%)] rounded-3xl bg-ink/6" />
          <div className="mt-14 h-28 w-full rounded-3xl bg-ink/5" />
        </div>
      </PageShell>
    );
  }

  const status = order.status as OrderStatus;
  const fulfilment = order.fulfilment as Fulfilment;
  const editable = status === "received";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    } catch {
      toast(window.location.href);
    }
  };

  return (
    <PageShell
      right={
        <button type="button" onClick={copy} className="btn btn-quiet h-14 !px-5">
          Copy link
        </button>
      }
    >
      <section className="pt-8 md:pt-14">
        <div className="num font-display text-[40px] leading-none text-ink-soft md:text-[44px]">{order.number}</div>
        <h1 className="mt-3 font-display text-[52px] leading-[1.02] md:text-[84px]">{brand.statusHeadlines[status]}</h1>
        <p className="mt-4 text-[16px] text-ink-soft md:text-[18px]">Placed {stamp(order.createdAt)}</p>
      </section>

      <section className="mt-10 md:mt-14">
        <TagRail order={order} fresh={fresh} />
      </section>

      <div className="mt-14 grid grid-cols-1 gap-12 md:mt-20 md:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] md:gap-14">
        <div className="space-y-12">
          <Delivery order={order} />

          {status !== "cancelled" && (
            <div>
              <h2 className="font-display text-[28px] md:text-[32px]">{brand.payment.headline}</h2>
              <p className="mt-3 max-w-[46ch] text-[18px] leading-relaxed">{paymentLine(fulfilment)}</p>
              {fulfilment === "ship" && (
                <p className="mt-2 text-[16px] [overflow-wrap:anywhere] text-ink-soft md:text-[18px]">
                  Venmo {brand.payment.venmo} · Zelle {brand.payment.zelle}
                </p>
              )}
            </div>
          )}

          {editable && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" className="btn btn-ink" onClick={() => setChanging(true)}>
                Change delivery
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => setCancelling(true)}>
                Cancel order
              </button>
            </div>
          )}

          <div>
            <h2 className="font-display text-[28px] md:text-[32px]">Questions?</h2>
            <div className="mt-3 max-w-[420px]">
              <ContactButtons text={`Hi ${brand.shortName}! About order ${order.number}: `} />
            </div>
          </div>
        </div>

        <aside>
          <KraftTag className={cn(status === "cancelled" && "opacity-60")}>
            <ul className="divide-y divide-ink/12">
              {order.items.map((it, i) => (
                <li key={`${it.pieceId}-${i}`} className="flex items-center gap-4 py-3">
                  <div className="grid h-[76px] w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper/70">
                    {it.imageUrl && <img src={it.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[18px] font-medium">{it.title}</div>
                    <div className="text-[16px] text-ink/70">
                      {it.era} · Tag {it.tagSize}
                    </div>
                  </div>
                  <div className="num text-[18px] font-semibold">{money(it.priceCents)}</div>
                </li>
              ))}
            </ul>
            <div className="mt-5 space-y-2">
              <div className="flex items-baseline justify-between text-[16px] md:text-[18px]">
                <span>Subtotal</span>
                <span className="num">{money2(order.subtotalCents)}</span>
              </div>
              <div className="flex items-baseline justify-between text-[16px] md:text-[18px]">
                <span>{fulfilment === "ship" ? "Shipping" : "Pickup"}</span>
                <span className="num">{order.shippingCents ? money2(order.shippingCents) : "Free"}</span>
              </div>
            </div>
            <div className="my-4 border-t border-dashed border-ink/25" />
            <div className="flex items-baseline justify-between">
              <span className="text-[18px] font-semibold">Total</span>
              <span className="num font-display text-[44px] leading-none">{money2(order.totalCents)}</span>
            </div>
            {order.note && <p className="mt-5 text-[16px] text-ink/75 italic md:text-[18px]">“{order.note}”</p>}
          </KraftTag>
          <p className="mt-4 text-[16px] [overflow-wrap:anywhere] text-ink-soft md:text-[18px]">
            {order.email} · {order.phone}
          </p>
        </aside>
      </div>

      <ChangeDelivery order={order} open={changing} onClose={() => setChanging(false)} onSaved={() => q.refetch()} />
      <CancelOrder order={order} open={cancelling} onClose={() => setCancelling(false)} onDone={() => q.refetch()} />
      <span className="sr-only" aria-live="polite">
        {STATUS_LABEL[status]}
      </span>
    </PageShell>
  );
}
