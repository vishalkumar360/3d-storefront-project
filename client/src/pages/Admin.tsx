import { Drawer } from "@/components/shop/Drawer";
import { Field, Input } from "@/components/shop/OrderForm";
import { PageShell } from "@/components/shop/PageShell";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { type RouterOutputs } from "@/lib/catalog";
import { rememberReturn } from "@/lib/returnTo";
import { inchesNumber, money, money2, prettyPhone, stamp } from "@/lib/format";
import { NEXT, NEXT_LABEL, OPEN_STATUSES, STATUS_LABEL, type Fulfilment, type OrderStatus } from "@/lib/orders";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { brand, type WallId } from "@shared/brand.config";
import { ExternalLink, ImagePlus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

type AdminOrder = RouterOutputs["admin"]["orders"][number];
type AdminPiece = RouterOutputs["admin"]["pieces"][number];
type PieceStatus = AdminPiece["status"];

function useNoIndex(title: string) {
  useEffect(() => {
    document.title = title;
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex";
    document.head.appendChild(m);
    return () => m.remove();
  }, [title]);
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  size = "md",
}: {
  value: T;
  options: { id: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <div role="radiogroup" className={cn("inline-flex rounded-full bg-ink/6 p-1", className)}>
      {options.map(o => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "flex-1 rounded-full px-3 font-semibold whitespace-nowrap transition-all md:px-4",
            size === "lg" ? "min-h-[56px] text-[18px] md:px-6" : "min-h-[48px] text-[16px]",
            value === o.id ? "bg-paper text-ink shadow-[0_4px_14px_-6px_rgba(30,29,27,.35)]" : "text-ink-soft hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function StatusPill({ status }: { status: OrderStatus }) {
  const tone =
    status === "received"
      ? "bg-rust text-paper"
      : status === "cancelled"
        ? "bg-ink/8 text-ink-soft line-through"
        : status === "shipped" || status === "picked_up"
          ? "bg-ink/8 text-ink"
          : "bg-brass/25 text-ink";
  return <span className={cn("inline-flex h-8 items-center rounded-full px-3 text-[16px] font-semibold whitespace-nowrap", tone)}>{STATUS_LABEL[status]}</span>;
}

/* ───────────────────────── Orders ───────────────────────── */

type Filter = "todo" | OrderStatus | "all";

function useAdminRefresh() {
  const utils = trpc.useUtils();
  return () => {
    utils.admin.orders.invalidate();
    utils.admin.pieces.invalidate();
    utils.shop.catalog.invalidate();
  };
}

function OrderBlock({ o }: { o: AdminOrder }) {
  const refresh = useAdminRefresh();
  const status = o.status as OrderStatus;
  const fulfilment = o.fulfilment as Fulfilment;
  const next = NEXT[fulfilment][status];
  const [tracking, setTracking] = useState(o.trackingNumber ?? "");
  const [confirmCancel, setConfirmCancel] = useState(false);
  useEffect(() => setTracking(o.trackingNumber ?? ""), [o.trackingNumber]);
  useEffect(() => {
    if (!confirmCancel) return;
    const t = setTimeout(() => setConfirmCancel(false), 4000);
    return () => clearTimeout(t);
  }, [confirmCancel]);
  const setStatus = trpc.admin.setStatus.useMutation({
    onSuccess: (_d, v) => {
      toast.success(`${o.number}: ${STATUS_LABEL[v.status as OrderStatus]}`);
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const saveTracking = trpc.admin.setTracking.useMutation({
    onSuccess: () => {
      toast.success("Tracking saved");
      refresh();
    },
    onError: e => toast.error(e.message),
  });
  const needsTracking = fulfilment === "ship" && (status === "packed" || status === "shipped");
  const text = `Hi ${o.name.split(" ")[0]}, it's ${brand.shortName} about order ${o.number}. `;
  const digits = o.phone.replace(/\D/g, "");
  const e164 = digits.length === 10 ? `+1${digits}` : `+${digits}`;
  const links = [
    { label: "Call", href: `tel:${e164}` },
    { label: "Text", href: `sms:${e164}?&body=${encodeURIComponent(text)}` },
    { label: "WhatsApp", href: `https://wa.me/${e164.replace("+", "")}?text=${encodeURIComponent(text)}` },
    { label: "Email", href: `mailto:${o.email}?subject=${encodeURIComponent(`Your ${brand.shortName} order ${o.number}`)}` },
  ];
  const busy = setStatus.isPending || saveTracking.isPending;

  return (
    <article className={cn("rounded-[26px] bg-paper p-5 md:p-7", status === "cancelled" && "opacity-70")}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="num text-[18px] font-semibold">{o.number}</span>
            <StatusPill status={status} />
            <span className="text-[16px] text-ink-soft">{fulfilment === "ship" ? "Ship" : "Pickup"}</span>
          </div>
          <h3 className="mt-2 font-display text-[26px] leading-tight md:text-[30px]">{o.name}</h3>
          <div className="mt-1 text-[16px] text-ink-soft">Placed {stamp(o.createdAt)}</div>
        </div>
        <div className="num font-display text-[40px] leading-none">{money2(o.totalCents)}</div>
      </header>

      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
        {o.items.map(it => (
          <li key={it.id} className="flex items-center gap-3">
            <div className="grid h-16 w-14 shrink-0 place-items-center rounded-xl bg-plaster">
              {it.imageUrl && <img src={it.imageUrl} alt="" className="h-[86%] w-[86%] object-contain" />}
            </div>
            <div>
              <div className="text-[16px] font-medium md:text-[18px]">{it.title}</div>
              <div className="num text-[16px] text-ink-soft">
                {it.tagSize} · {money(it.priceCents)}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 grid gap-5 border-t border-ink/10 pt-5 md:grid-cols-2">
        <div className="text-[16px] leading-relaxed md:text-[18px]">
          {fulfilment === "ship" ? (
            <>
              {o.address1}
              {o.address2 ? `, ${o.address2}` : ""}
              <br />
              {o.city}, {o.state} {o.zip}
            </>
          ) : (
            <>Pickup at the counter</>
          )}
          {o.note && <p className="mt-2 text-ink-soft italic">“{o.note}”</p>}
        </div>
        <div>
          <div className="text-[16px] md:text-[18px]">
            <span className="block sm:inline">{prettyPhone(o.phone)}</span>
            <span className="hidden sm:inline"> · </span>
            <span className="block [overflow-wrap:anywhere] sm:inline">{o.email}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {links.map(l => (
              <a
                key={l.label}
                href={l.href}
                target={l.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                className="btn btn-quiet h-12 min-h-12 !px-4 text-[16px]"
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      {status !== "cancelled" && (
        <footer className="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
          {needsTracking && (
            <label className="block md:w-[300px]">
              <span className="mb-2 block text-[16px] font-medium">{brand.fulfilment.shipping.carrier} tracking number</span>
              <Input value={tracking} onChange={e => setTracking(e.target.value)} placeholder="9400 1000 0000 0000 0000 00" className="num" />
            </label>
          )}
          {status === "shipped" && tracking.trim() !== (o.trackingNumber ?? "") && (
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => saveTracking.mutate({ id: o.id, trackingNumber: tracking })}>
              Save tracking
            </button>
          )}
          {next && (
            <button
              type="button"
              className="btn btn-ink md:min-w-[220px]"
              disabled={busy}
              onClick={() => setStatus.mutate({ id: o.id, status: next, trackingNumber: next === "shipped" ? tracking : undefined })}
            >
              {NEXT_LABEL[next]}
            </button>
          )}
          <div className="flex gap-2 md:ml-auto">
            <a href={`/r/${o.token}`} target="_blank" rel="noreferrer" className="btn btn-quiet flex-1 md:flex-none">
              Customer page <ExternalLink className="size-[18px]" strokeWidth={1.8} />
            </a>
            {OPEN_STATUSES.includes(status) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => (confirmCancel ? setStatus.mutate({ id: o.id, status: "cancelled" }) : setConfirmCancel(true))}
                className={cn("btn flex-1 md:flex-none", confirmCancel ? "bg-rust text-paper" : "btn-quiet")}
              >
                {confirmCancel ? "Tap again to cancel" : "Cancel"}
              </button>
            )}
          </div>
        </footer>
      )}
    </article>
  );
}

function OrdersTab() {
  const q = trpc.admin.orders.useQuery(undefined, { refetchInterval: 30_000 });
  const [filter, setFilter] = useState<Filter>("todo");
  const list = q.data ?? [];
  const count = (f: Filter) =>
    f === "all" ? list.length : f === "todo" ? list.filter(o => OPEN_STATUSES.includes(o.status as OrderStatus)).length : list.filter(o => o.status === f).length;
  const shown = list.filter(o =>
    filter === "all" ? true : filter === "todo" ? OPEN_STATUSES.includes(o.status as OrderStatus) : o.status === filter,
  );
  const chips: { id: Filter; label: string }[] = [
    { id: "todo", label: "To do" },
    { id: "received", label: "Received" },
    { id: "packed", label: "Packed" },
    { id: "ready", label: "Ready" },
    { id: "shipped", label: "Shipped" },
    { id: "picked_up", label: "Picked up" },
    { id: "cancelled", label: "Cancelled" },
    { id: "all", label: "All" },
  ];
  return (
    <div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {chips.map(c => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilter(c.id)}
            className={cn(
              "inline-flex min-h-[52px] shrink-0 items-center gap-2 rounded-full px-5 text-[16px] font-semibold transition-colors md:text-[18px]",
              filter === c.id ? "bg-ink text-paper" : "bg-ink/6 text-ink hover:bg-ink/10",
            )}
          >
            {c.label}
            <span className={cn("num", filter === c.id ? "text-paper/70" : "text-ink-soft")}>{count(c.id)}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 space-y-4">
        {q.isLoading && <div className="h-48 rounded-[26px] bg-ink/5" />}
        {!q.isLoading && !shown.length && (
          <p className="py-16 text-center font-display text-[26px] text-ink-soft italic">{filter === "todo" ? "All caught up." : "Nothing here."}</p>
        )}
        {shown.map(o => (
          <OrderBlock key={o.id} o={o} />
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── Pieces ───────────────────────── */

type Draft = {
  id?: number;
  wall: WallId;
  title: string;
  era: string;
  tagSize: string;
  measurements: { label: string; inches: string }[];
  condition: string;
  price: string;
  imageUrl: string;
  imageKind: "cutout" | "photo";
  scale: number;
  hangAt: number;
  status: PieceStatus;
};

const wallOf = (id: WallId) => brand.walls.find(w => w.id === id) ?? brand.walls[0];

function blankDraft(wall: WallId): Draft {
  return {
    wall,
    title: "",
    era: "",
    tagSize: "",
    measurements: wallOf(wall).measureLabels.map(label => ({ label, inches: "" })),
    condition: "",
    price: "",
    imageUrl: "",
    imageKind: "cutout",
    scale: 1,
    hangAt: wall === "hats-bags" ? 0.25 : 0,
    status: "available",
  };
}

function draftFrom(p: AdminPiece): Draft {
  return {
    id: p.id,
    wall: p.wall as WallId,
    title: p.title,
    era: p.era,
    tagSize: p.tagSize,
    measurements: (p.measurements ?? []).map(m => ({ label: m.label, inches: String(m.inches) })),
    condition: p.condition,
    price: (p.priceCents / 100).toString(),
    imageUrl: p.imageUrl,
    imageKind: p.imageKind as Draft["imageKind"],
    scale: p.scale,
    hangAt: p.hangAt,
    status: p.status,
  };
}

/** Reads a photo, keeps it ≤1600 px, detects a transparent background and trims to the piece. */
async function preparePhoto(file: File) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * s));
  const h = Math.max(1, Math.round(bmp.height * s));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const px = ctx.getImageData(0, 0, w, h).data;
  let clear = 0;
  let x0 = w,
    y0 = h,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = px[(y * w + x) * 4 + 3];
      if (a < 250) clear++;
      if (a > 48) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  const kind: "cutout" | "photo" = clear / (w * h) > 0.02 && x1 > x0 ? "cutout" : "photo";
  let out = c;
  if (kind === "cutout") {
    const pad = Math.round(Math.max(w, h) * 0.01);
    const cx = Math.max(0, x0 - pad);
    const cy = Math.max(0, y0 - pad);
    const cw = Math.min(w, x1 + pad + 1) - cx;
    const ch = Math.min(h, y1 + pad + 1) - cy;
    out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    out.getContext("2d")!.drawImage(c, cx, cy, cw, ch, 0, 0, cw, ch);
  }
  const toBlob = (type: string, q?: number) => new Promise<Blob | null>(r => out.toBlob(r, type, q));
  let blob = await toBlob("image/webp", 0.9);
  if (!blob || blob.type !== "image/webp") blob = kind === "cutout" ? await toBlob("image/png") : await toBlob("image/jpeg", 0.88);
  if (!blob) throw new Error("Could not read that picture");
  const base64 = await new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(",")[1] ?? "");
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob!);
  });
  return { base64, contentType: blob.type as "image/webp" | "image/png" | "image/jpeg", kind };
}

function PieceEditor({ draft, onClose }: { draft: Draft | null; onClose: () => void }) {
  const refresh = useAdminRefresh();
  const [d, setD] = useState<Draft | null>(draft);
  const [err, setErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (draft) {
      setD(draft);
      setErr(null);
    }
  }, [draft]);
  const upload = trpc.admin.uploadImage.useMutation();
  const save = trpc.admin.savePiece.useMutation({
    onSuccess: () => {
      toast.success("Saved");
      refresh();
      onClose();
    },
    onError: e => setErr(e.message),
  });
  if (!d) return <Drawer open={false} onClose={onClose} label="Piece" title="" children={null} />;
  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    setUploading(true);
    try {
      const p = await preparePhoto(f);
      const stem = (d.title || f.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36) || "piece";
      const { url } = await upload.mutateAsync({ fileName: `${stem}-${Date.now().toString(36)}`, contentType: p.contentType, base64: p.base64 });
      setD(cur => (cur ? { ...cur, imageUrl: url, imageKind: p.kind } : cur));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  const submit = () => {
    const price = Math.round(parseFloat(d.price.replace(/[₹$,\s]/g, "")) * 100);
    const measurements = d.measurements
      .filter(m => m.label.trim() && m.inches.trim() !== "")
      .map(m => ({ label: m.label.trim(), inches: parseFloat(m.inches) }))
      .filter(m => Number.isFinite(m.inches));
    if (!d.imageUrl) return setErr("Add a photo first.");
    if (d.title.trim().length < 2) return setErr("Give it a name.");
    if (d.era.trim().length < 2) return setErr("Add the era, like 1970s.");
    if (!d.tagSize.trim()) return setErr("Add the size on the tag.");
    if (d.condition.trim().length < 2) return setErr("Add a short condition note.");
    if (!Number.isFinite(price) || price < 0) return setErr("Price looks off.");
    save.mutate({
      id: d.id,
      wall: d.wall,
      title: d.title.trim(),
      era: d.era.trim(),
      tagSize: d.tagSize.trim(),
      measurements,
      condition: d.condition.trim().slice(0, 200),
      priceCents: price,
      imageUrl: d.imageUrl,
      imageKind: d.imageKind,
      scale: Math.min(3, Math.max(0.3, d.scale)),
      hangAt: Math.min(0.9, Math.max(0, d.hangAt)),
      status: d.status,
    });
  };

  return (
    <Drawer
      open={!!draft}
      onClose={onClose}
      label={d.id ? "Edit piece" : "New piece"}
      title={d.id ? "Edit piece" : "New piece"}
      footer={
        <div>
          {err && <p className="mb-3 text-[16px] font-medium text-rust">{err}</p>}
          <button type="button" className="btn btn-ink w-full" onClick={submit} disabled={save.isPending || uploading}>
            {save.isPending ? "Saving…" : d.id ? "Save changes" : "Put it on the wall"}
          </button>
        </div>
      }
    >
      <div className="space-y-7 pt-2">
        <div>
          <button
            type="button"
            onClick={() => file.current?.click()}
            className="group relative grid h-[240px] w-full place-items-center overflow-hidden rounded-[22px] bg-plaster transition-colors hover:bg-plaster-deep"
          >
            {d.imageUrl ? (
              d.imageKind === "photo" ? (
                <div className="kraft relative rounded-[14px] p-3 pt-7 shadow-[0_14px_26px_-16px_rgba(30,29,27,.6)]">
                  <span className="eyelet absolute top-2 left-1/2 -translate-x-1/2" />
                  <img src={d.imageUrl} alt="" className="max-h-[170px] max-w-[200px] rounded-[6px] object-contain" />
                </div>
              ) : (
                <img src={d.imageUrl} alt="" className="h-[86%] w-[86%] object-contain drop-shadow-[0_10px_14px_rgba(30,29,27,.25)]" />
              )
            ) : (
              <span className="flex flex-col items-center gap-2 text-[18px] font-semibold text-ink-soft">
                <ImagePlus className="size-8" strokeWidth={1.6} />
                Add a photo
              </span>
            )}
            {uploading && <span className="absolute inset-0 grid place-items-center bg-plaster/80 text-[18px] font-semibold">Uploading…</span>}
            {d.imageUrl && !uploading && (
              <span className="absolute right-3 bottom-3 rounded-full bg-paper/90 px-4 py-2 text-[16px] font-semibold opacity-90">Replace</span>
            )}
          </button>
          <input ref={file} type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={e => pick(e.target.files?.[0])} />
          {d.imageUrl && (
            <p className="mt-2 text-[16px] text-ink-soft">
              {d.imageKind === "cutout" ? "Transparent background: hangs as it is." : "Has a background: hangs as a photo on a tag."}
            </p>
          )}
        </div>

        <div>
          <div className="mb-2 text-[16px] font-medium md:text-[18px]">Wall</div>
          <div className="grid grid-cols-2 gap-2">
            {brand.walls.map(w => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  const blankMeasures = d.measurements.every(m => !m.inches.trim());
                  set({
                    wall: w.id,
                    measurements: blankMeasures ? w.measureLabels.map(label => ({ label, inches: "" })) : d.measurements,
                    hangAt: w.id === "hats-bags" ? d.hangAt || 0.25 : 0,
                  });
                }}
                className={cn(
                  "min-h-[56px] rounded-2xl border px-4 text-[16px] font-semibold transition-colors md:text-[18px]",
                  d.wall === w.id ? "border-ink bg-ink text-paper" : "border-ink/15 hover:border-ink/35",
                )}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Name">
          <Input value={d.title} onChange={e => set({ title: e.target.value })} placeholder="Rust Suede Trucker" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Era">
            <Input value={d.era} onChange={e => set({ era: e.target.value })} placeholder="1970s" />
          </Field>
          <Field label="Size on tag">
            <Input value={d.tagSize} onChange={e => set({ tagSize: e.target.value })} placeholder="M" />
          </Field>
        </div>
        <Field label="Price">
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[18px] text-ink-soft">₹</span>
            <Input value={d.price} onChange={e => set({ price: e.target.value })} inputMode="decimal" placeholder="120" className="num !pl-8" />
          </div>
        </Field>

        <div>
          <div className="mb-2 text-[16px] font-medium md:text-[18px]">Measurements, inches</div>
          <div className="space-y-2">
            {d.measurements.map((m, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  value={m.label}
                  aria-label="Measurement"
                  onChange={e => set({ measurements: d.measurements.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })}
                  className="flex-1"
                />
                <Input
                  value={m.inches}
                  aria-label={`${m.label} in inches`}
                  inputMode="decimal"
                  placeholder="0"
                  onChange={e => set({ measurements: d.measurements.map((x, j) => (j === i ? { ...x, inches: e.target.value } : x)) })}
                  className="num w-[96px] text-right"
                />
                <button
                  type="button"
                  aria-label={`Remove ${m.label}`}
                  className="btn btn-quiet w-14 shrink-0 !px-0"
                  onClick={() => set({ measurements: d.measurements.filter((_, j) => j !== i) })}
                >
                  <X className="size-5" strokeWidth={1.8} />
                </button>
              </div>
            ))}
          </div>
          {d.measurements.length < 8 && (
            <button type="button" className="btn btn-quiet mt-2" onClick={() => set({ measurements: [...d.measurements, { label: "", inches: "" }] })}>
              <Plus className="size-5" strokeWidth={1.8} /> Measurement
            </button>
          )}
        </div>

        <Field label="Condition" hint={`${d.condition.length}/200`}>
          <textarea
            value={d.condition}
            maxLength={200}
            onChange={e => set({ condition: e.target.value })}
            className="field text-[17px] md:text-[18px]"
            placeholder="Soft nap, light wear at the cuffs, every snap works."
          />
        </Field>

        <div>
          <div className="mb-2 text-[16px] font-medium md:text-[18px]">Status</div>
          <Segmented
            value={d.status}
            onChange={v => set({ status: v })}
            className="w-full"
            options={[
              { id: "available", label: "Available" },
              { id: "reserved", label: "Reserved" },
              { id: "sold", label: "Sold" },
            ]}
          />
        </div>

        <div className="space-y-5 rounded-[22px] bg-plaster/70 p-5">
          <label className="block">
            <span className="mb-2 flex justify-between text-[16px] font-medium md:text-[18px]">
              Size on the wall <span className="num text-ink-soft">×{d.scale.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0.3}
              max={2}
              step={0.01}
              value={d.scale}
              onChange={e => set({ scale: parseFloat(e.target.value) })}
              className="h-10 w-full accent-[var(--ink)]"
            />
          </label>
          {d.wall === "hats-bags" && (
            <label className="block">
              <span className="mb-2 flex justify-between text-[16px] font-medium md:text-[18px]">
                Peg position <span className="num text-ink-soft">{Math.round(d.hangAt * 100)}% down</span>
              </span>
              <input
                type="range"
                min={0}
                max={0.9}
                step={0.01}
                value={d.hangAt}
                onChange={e => set({ hangAt: parseFloat(e.target.value) })}
                className="h-10 w-full accent-[var(--ink)]"
              />
            </label>
          )}
        </div>
      </div>
    </Drawer>
  );
}

function PieceRow({ p, onEdit }: { p: AdminPiece; onEdit: () => void }) {
  const refresh = useAdminRefresh();
  const setStatus = trpc.admin.setPieceStatus.useMutation({
    onSuccess: () => refresh(),
    onError: e => toast.error(e.message),
  });
  const m = (p.measurements ?? []).slice(0, 3).map(x => `${x.label} ${inchesNumber(x.inches)}″`).join(" · ");
  return (
    <li className="flex flex-col gap-4 py-4 md:flex-row md:items-center">
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-4 text-left">
        <div className="grid h-20 w-16 shrink-0 place-items-center rounded-xl bg-plaster">
          <img src={p.imageUrl} alt="" className={cn("h-[86%] w-[86%] object-contain", p.status === "sold" && "opacity-50 grayscale")} />
        </div>
        <div className="min-w-0">
          <div className="truncate text-[18px] font-medium">{p.title}</div>
          <div className="truncate text-[16px] text-ink-soft">
            {p.era} · Tag {p.tagSize}
            {m && <span className="hidden lg:inline"> · {m}</span>}
          </div>
        </div>
        <div className="num ml-auto pl-3 text-[18px] font-semibold">{money(p.priceCents)}</div>
      </button>
      <div className="flex items-center gap-2">
        <Segmented
          value={p.status}
          onChange={v => setStatus.mutate({ id: p.id, status: v })}
          className="min-w-0 flex-1 md:flex-none"
          options={[
            { id: "available", label: "Available" },
            { id: "reserved", label: "Reserved" },
            { id: "sold", label: "Sold" },
          ]}
        />
        <button type="button" className="btn btn-quiet h-14 shrink-0 !px-4 md:!px-5" onClick={onEdit}>
          Edit
        </button>
      </div>
    </li>
  );
}

function PiecesTab() {
  const q = trpc.admin.pieces.useQuery();
  const [draft, setDraft] = useState<Draft | null>(null);
  const byWall = useMemo(() => {
    const m = new Map<WallId, AdminPiece[]>(brand.walls.map(w => [w.id, []]));
    for (const p of q.data ?? []) m.get(p.wall as WallId)?.push(p);
    m.forEach(list => list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id));
    return m;
  }, [q.data]);
  return (
    <div>
      <button type="button" className="btn btn-ink" onClick={() => setDraft(blankDraft(brand.walls[0].id))}>
        <Plus className="size-5" strokeWidth={2} /> Add a piece
      </button>
      {q.isLoading && <div className="mt-8 h-64 rounded-[26px] bg-ink/5" />}
      <div className="mt-8 space-y-10">
        {brand.walls.map(w => {
          const list = byWall.get(w.id) ?? [];
          const left = list.filter(p => p.status === "available").length;
          return (
            <section key={w.id} className="rounded-[26px] bg-paper px-5 pt-5 pb-2 md:px-7 md:pt-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-[28px] md:text-[32px]">{w.label}</h2>
                <span className="text-[16px] text-ink-soft md:text-[18px]">
                  {left} of {list.length} available
                </span>
              </div>
              <ul className="mt-2 divide-y divide-ink/10">
                {list.map(p => (
                  <PieceRow key={p.id} p={p} onEdit={() => setDraft(draftFrom(p))} />
                ))}
              </ul>
              <button type="button" className="btn btn-quiet my-4" onClick={() => setDraft(blankDraft(w.id))}>
                <Plus className="size-5" strokeWidth={1.8} /> {w.label}
              </button>
            </section>
          );
        })}
      </div>
      <PieceEditor draft={draft} onClose={() => setDraft(null)} />
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */

function LocalPasswordChangeDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch("/api/local-admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error ?? "Could not change password");
      }
      toast.success("Local owner password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setPending(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      label="Change local owner password"
      title="Change password"
      footer={
        <button type="submit" form="local-password-change" className="btn btn-ink w-full" disabled={pending}>
          {pending ? "Saving…" : "Save new password"}
        </button>
      }
    >
      <form id="local-password-change" onSubmit={submit} className="space-y-5 pt-4">
        <Field label="Current password">
          <Input
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={currentPassword}
            onChange={event => setCurrentPassword(event.target.value)}
          />
        </Field>
        <Field label="New password" hint="Use 8–128 characters.">
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={newPassword}
            onChange={event => setNewPassword(event.target.value)}
          />
        </Field>
        <Field label="Confirm new password">
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={confirmPassword}
            onChange={event => setConfirmPassword(event.target.value)}
          />
        </Field>
        {error && <p role="alert" className="text-sm text-rust">{error}</p>}
      </form>
    </Drawer>
  );
}

function Dashboard({ name, onSignOut, canChangeLocalPassword }: { name: string; onSignOut: () => void; canChangeLocalPassword: boolean }) {
  const [tab, setTab] = useState<"orders" | "pieces">(() => (location.hash === "#pieces" ? "pieces" : "orders"));
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const orders = trpc.admin.orders.useQuery(undefined, { refetchInterval: 30_000 });
  const todo = (orders.data ?? []).filter(o => o.status === "received").length;
  useEffect(() => {
    history.replaceState(null, "", tab === "pieces" ? "#pieces" : location.pathname);
  }, [tab]);
  return (
    <PageShell
      wide
      right={
        <div className="flex items-center gap-3">
          <span className="hidden text-[16px] text-ink-soft md:inline md:text-[18px]">{name}</span>
          {canChangeLocalPassword && (
            <button type="button" className="btn btn-quiet h-14 !px-4" onClick={() => setChangePasswordOpen(true)}>
              Change password
            </button>
          )}
          <button type="button" className="btn btn-quiet h-14 !px-5" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      }
    >
      <div className="pt-6 md:pt-10">
        <Segmented
          size="lg"
          value={tab}
          onChange={setTab}
          options={[
            {
              id: "orders",
              label: (
                <span className="inline-flex items-center gap-2">
                  Orders
                  {todo > 0 && <span className="num grid h-7 min-w-7 place-items-center rounded-full bg-rust px-2 text-[16px] text-paper">{todo}</span>}
                </span>
              ),
            },
            { id: "pieces", label: "Pieces" },
          ]}
        />
      </div>
      <div className="mt-8">{tab === "orders" ? <OrdersTab /> : <PiecesTab />}</div>
      <LocalPasswordChangeDrawer open={changePasswordOpen} onClose={() => setChangePasswordOpen(false)} />
    </PageShell>
  );
}

export default function Admin() {
  const { user, loading, logout, refresh } = useAuth();
  const [localPassword, setLocalPassword] = useState("");
  const [localLoginError, setLocalLoginError] = useState<string | null>(null);
  const [localLoginPending, setLocalLoginPending] = useState(false);
  useNoIndex(`Owner · ${brand.name}`);
  const oauthConfigured = Boolean(window.__MANUS_CONFIG__?.projectId && window.__MANUS_CONFIG__?.oauthPortalUrl);

  const signInLocally = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalLoginError(null);
    setLocalLoginPending(true);
    try {
      const response = await fetch("/api/local-admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ password: localPassword }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error ?? "Local sign-in failed");
      }
      await refresh();
    } catch (error) {
      setLocalLoginError(error instanceof Error ? error.message : "Local sign-in failed");
    } finally {
      setLocalPassword("");
      setLocalLoginPending(false);
    }
  };

  if (loading) {
    return (
      <PageShell wide>
        <div className="pt-10">
          <div className="h-14 w-64 rounded-full bg-ink/6" />
          <div className="mt-8 h-56 rounded-[26px] bg-ink/5" />
        </div>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          <h1 className="font-display text-[48px] leading-[1.04] md:text-[72px]">The back room.</h1>
          <p className="max-w-[40ch] text-[18px] text-ink-soft">Orders and pieces for {brand.name}. Owner only.</p>
          {import.meta.env.DEV && (
            <form onSubmit={signInLocally} className="w-full max-w-sm space-y-4 rounded-[26px] bg-paper p-6">
              <h2 className="font-display text-[26px]">Local development sign-in</h2>
              <Field label="Local owner password">
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  placeholder="Enter your local password"
                  value={localPassword}
                  onChange={event => setLocalPassword(event.target.value)}
                />
              </Field>
              {localLoginError && <p role="alert" className="text-sm text-rust">{localLoginError}</p>}
              <button type="submit" className="btn btn-ink w-full" disabled={localLoginPending}>
                {localLoginPending ? "Signing in…" : "Sign in locally"}
              </button>
            </form>
          )}
          {oauthConfigured ? (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                rememberReturn("/admin");
                startLogin();
              }}
            >
              Sign in with Manus
            </button>
          ) : (
            <p className="max-w-[40ch] text-sm text-ink-soft">
              Manus OAuth isn’t configured. {import.meta.env.DEV ? "Use the local sign-in above." : "Contact the site administrator."}
            </p>
          )}
        </section>
      </PageShell>
    );
  }

  if (user.role !== "admin") {
    return (
      <PageShell>
        <section className="flex min-h-[70dvh] flex-col items-start justify-center gap-6">
          <h1 className="font-display text-[44px] leading-[1.04] md:text-[68px]">This room is for the shop owner.</h1>
          <p className="max-w-[44ch] text-[18px] text-ink-soft">You're signed in as {user.name || user.email || "a guest"}, which isn't the owner account.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-quiet" onClick={() => logout()}>
              Sign out
            </button>
            <a href="/" className="btn btn-ink">
              Back to the showroom
            </a>
          </div>
        </section>
      </PageShell>
    );
  }

  return (
    <Dashboard
      name={user.name || user.email || "Owner"}
      onSignOut={() => logout()}
      canChangeLocalPassword={import.meta.env.DEV && user.openId === "local-development-owner"}
    />
  );
}
