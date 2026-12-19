import { AddressFields, checkAddress, cleanAddress, DeliveryChoice, emptyAddress, Field, Input, type AddressValues, type Errors } from "@/components/shop/OrderForm";
import { KraftTag, PageShell } from "@/components/shop/PageShell";
import { useBag } from "@/lib/bag";
import { useCatalog, type CatalogPiece } from "@/lib/catalog";
import { money, money2 } from "@/lib/format";
import { paymentLine, shippingCents, type Fulfilment } from "@/lib/orders";
import { trpc } from "@/lib/trpc";
import { brand } from "@shared/brand.config";
import { ArrowLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";

const CONTACT_KEY = "lt-contact-v1";
type Contact = { name: string; email: string; phone: string };

function readContact(): Contact & { fulfilment?: Fulfilment; address?: AddressValues } {
  try {
    return { name: "", email: "", phone: "", ...JSON.parse(localStorage.getItem(CONTACT_KEY) || "{}") };
  } catch {
    return { name: "", email: "", phone: "" };
  }
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={strong ? "text-[18px] font-semibold" : "text-[16px] md:text-[18px]"}>{label}</span>
      <span className={strong ? "num font-display text-[44px] leading-none" : "num text-[18px]"}>{value}</span>
    </div>
  );
}

function ItemList({ items }: { items: CatalogPiece[] }) {
  return (
    <ul className="divide-y divide-ink/12">
      {items.map(p => (
        <li key={p.id} className="flex items-center gap-4 py-3">
          <div className="grid h-[76px] w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-paper/70">
            <img src={p.imageUrl} alt="" className="h-[88%] w-[88%] object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[18px] font-medium">{p.title}</div>
            <div className="text-[16px] text-ink/70">
              {p.era} · Tag {p.tagSize}
            </div>
          </div>
          <div className="num text-[18px] font-semibold">{money(p.priceCents)}</div>
        </li>
      ))}
    </ul>
  );
}

export default function Checkout() {
  const bag = useBag();
  const { byId, isLoading, isError, usingPreviewCatalog } = useCatalog();
  const utils = trpc.useUtils();
  const [, go] = useLocation();
  const saved = useMemo(readContact, []);
  const [how, setHow] = useState<Fulfilment>(saved.fulfilment ?? "ship");
  const [contact, setContact] = useState<Contact>({ name: saved.name, email: saved.email, phone: saved.phone });
  const [addr, setAddr] = useState<AddressValues>(saved.address ?? emptyAddress);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const place = trpc.order.place.useMutation();

  useEffect(() => {
    document.title = `Checkout · ${brand.name}`;
  }, []);

  const inBag = bag.ids.map(id => byId.get(id)).filter((p): p is CatalogPiece => !!p);
  const ready = inBag.filter(p => p.status === "available");
  const gone = inBag.filter(p => p.status !== "available");
  const goneKey = gone.map(p => p.id).join(",");

  // Pieces someone else got first leave the bag, with a plain note.
  useEffect(() => {
    if (isLoading || !gone.length) return;
    setNotice(
      gone.length === 1
        ? `${gone[0].title} went to someone else first, so it left your bag.`
        : `${gone.length} pieces went to someone else first, so they left your bag.`,
    );
    bag.removeMany(gone.map(p => p.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, goneKey]);

  const subtotal = ready.reduce((s, p) => s + p.priceCents, 0);
  const ship = shippingCents(how);
  const total = subtotal + ship;

  const validate = (): Errors => {
    const e: Errors = {};
    if (contact.name.trim().length < 2) e.name = "Your name, please";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) e.email = "That email looks off";
    if (contact.phone.replace(/\D/g, "").length < 7) e.phone = "A number we can text";
    if (how === "ship") Object.assign(e, checkAddress(addr));
    return e;
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!ready.length || place.isPending) return;
    const e = validate();
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    try {
      localStorage.setItem(CONTACT_KEY, JSON.stringify({ ...contact, fulfilment: how, address: addr }));
    } catch {
      /* private mode */
    }
    place.mutate(
      {
        pieceIds: ready.map(p => p.id),
        name: contact.name.trim(),
        email: contact.email.trim(),
        phone: contact.phone.trim(),
        note: note.trim() || undefined,
        fulfilment: how,
        ...(how === "ship" ? cleanAddress(addr) : {}),
      },
      {
        onSuccess: r => {
          bag.clear();
          utils.shop.catalog.invalidate();
          try {
            sessionStorage.setItem("lt-just-placed", r.token);
          } catch {
            /* ignore */
          }
          go(`/r/${r.token}`);
        },
        onError: err => {
          const m = /^unavailable:([\d,]+)/.exec(err.message);
          if (m) {
            const ids = m[1].split(",").map(Number);
            const names = ids.map(id => byId.get(id)?.title).filter(Boolean);
            bag.removeMany(ids);
            utils.shop.catalog.invalidate();
            setNotice(
              names.length === 1
                ? `${names[0]} just went to someone else, so it left your bag. The rest is still here.`
                : "Some pieces just went to someone else, so they left your bag. The rest is still here.",
            );
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
          }
          setNotice("That didn't go through. Try once more, or message us and we'll hold it for you.");
        },
      },
    );
  };

  const placeButton = (
    <button type="submit" form="checkout" className="btn btn-ink w-full text-[18px]" disabled={!ready.length || place.isPending}>
      {place.isPending ? "Placing your order…" : `Place order · ${money2(total)}`}
    </button>
  );

  const summary = (
    <>
      <Line label="Subtotal" value={money2(subtotal)} />
      <div className="mt-2">
        <Line label={how === "ship" ? "Shipping" : "Pickup"} value={ship ? money2(ship) : "Free"} />
      </div>
      <div className="my-4 border-t border-dashed border-ink/25" />
      <Line label="Total" value={money2(total)} strong />
      <div className="mt-5 text-[16px] leading-relaxed md:text-[18px]">
        <p className="font-semibold">{brand.payment.headline}</p>
        <p className="text-ink/75">{paymentLine(how)}</p>
      </div>
    </>
  );

  if (usingPreviewCatalog) {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          <h1 className="font-display text-[48px] leading-[1.04] md:text-[72px]">The live catalog is unavailable.</h1>
          <p className="max-w-[42ch] text-[18px] text-ink-soft">Connect the shop database before placing an order. The sample preview is browse-only.</p>
          <Link href="/" className="btn btn-ink">
            Back to the rail
          </Link>
        </section>
      </PageShell>
    );
  }

  if (!isLoading && !isError && !ready.length) {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          {notice && (
            <p className="max-w-[34ch] rounded-2xl bg-rust/10 px-5 py-4 text-[18px] text-[color-mix(in_srgb,var(--rust)_80%,black)]">{notice}</p>
          )}
          <h1 className="font-display text-[48px] leading-[1.04] md:text-[72px]">Your bag is empty.</h1>
          <Link href="/" className="btn btn-ink">
            Back to the rail
          </Link>
        </section>
      </PageShell>
    );
  }

  return (
    <PageShell
      right={
        <Link href="/" className="btn btn-quiet h-14 !px-5">
          <ArrowLeft className="size-5" strokeWidth={1.8} />
          <span className="hidden sm:inline">Keep looking</span>
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-10 pt-6 md:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] md:gap-14 md:pt-12">
        <div>
          <h1 className="font-display text-[48px] leading-[1.02] md:text-[76px]">Almost yours.</h1>
          {notice && (
            <p role="status" className="mt-6 max-w-[46ch] rounded-2xl bg-rust/10 px-5 py-4 text-[18px] text-[color-mix(in_srgb,var(--rust)_80%,black)]">
              {notice}
            </p>
          )}

          {/* Phone: the pieces come first, the totals sit under the form. */}
          <div className="mt-8 md:hidden">
            <KraftTag>
              <ItemList items={ready} />
            </KraftTag>
          </div>

          <form id="checkout" ref={formRef} onSubmit={submit} noValidate className="mt-10 space-y-12 md:mt-12">
            <section>
              <h2 className="mb-4 font-display text-[28px] md:text-[32px]">How it gets to you</h2>
              <DeliveryChoice value={how} onChange={setHow} />
            </section>

            <section>
              <h2 className="mb-4 font-display text-[28px] md:text-[32px]">Who it's for</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name" error={errors.name} className="sm:col-span-2">
                  <Input
                    name="name"
                    autoComplete="name"
                    value={contact.name}
                    onChange={e => setContact({ ...contact, name: e.target.value })}
                    invalid={!!errors.name}
                  />
                </Field>
                <Field label="Email" error={errors.email}>
                  <Input
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={contact.email}
                    onChange={e => setContact({ ...contact, email: e.target.value })}
                    invalid={!!errors.email}
                  />
                </Field>
                <Field label="Phone" error={errors.phone}>
                  <Input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="(555) 010-0000"
                    value={contact.phone}
                    onChange={e => setContact({ ...contact, phone: e.target.value })}
                    invalid={!!errors.phone}
                  />
                </Field>
              </div>
            </section>

            {how === "ship" && (
              <section>
                <h2 className="mb-4 font-display text-[28px] md:text-[32px]">Where to send it</h2>
                <AddressFields value={addr} onChange={setAddr} errors={errors} />
              </section>
            )}

            <section>
              <Field label="Anything we should know?" hint="Optional">
                <textarea
                  name="note"
                  maxLength={400}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  className="field text-[17px] md:text-[18px]"
                  placeholder="Gift wrap, a pickup day, a question about fit…"
                />
              </Field>
            </section>
          </form>

          <div className="mt-10 md:hidden">
            {summary}
            <div className="mt-6">{placeButton}</div>
          </div>
        </div>

        <aside className="hidden md:block">
          <div className="sticky top-6">
            <KraftTag>
              <ItemList items={ready} />
              <div className="mt-5">{summary}</div>
              <div className="mt-6">{placeButton}</div>
            </KraftTag>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
