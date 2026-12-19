import { money } from "@/lib/format";
import { type Fulfilment } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { brand } from "@shared/brand.config";
import { type InputHTMLAttributes, type ReactNode } from "react";

export type AddressValues = { address1: string; address2: string; city: string; state: string; zip: string };
export const emptyAddress: AddressValues = { address1: "", address2: "", city: "", state: "", zip: "" };
export type Errors = Partial<Record<string, string>>;

/** Same rules as the server (server/routers.ts fulfilmentInput). */
export function checkAddress(a: AddressValues): Errors {
  const e: Errors = {};
  if (!a.address1.trim()) e.address1 = "Street address, please";
  if (!a.city.trim()) e.city = "City, please";
  if (!/^[A-Za-z]{2}$/.test(a.state.trim())) e.state = "2 letters, like TX";
  if (!/^\d{5}(-\d{4})?$/.test(a.zip.trim())) e.zip = "5-digit ZIP";
  return e;
}

export function cleanAddress(a: AddressValues) {
  return {
    address1: a.address1.trim(),
    address2: a.address2.trim() || undefined,
    city: a.city.trim(),
    state: a.state.trim().toUpperCase(),
    zip: a.zip.trim(),
  };
}

export function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-2 flex items-baseline justify-between gap-3 text-[16px] font-medium md:text-[18px]">
        {label}
        {hint && <span className="font-normal text-ink-soft">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1.5 block text-[16px] font-medium text-rust">{error}</span>}
    </label>
  );
}

export function Input({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      {...rest}
      aria-invalid={invalid || undefined}
      className={cn("field text-[17px] md:text-[18px]", invalid && "!border-rust", className)}
    />
  );
}

/** Two big choices: ship it or pick it up. */
export function DeliveryChoice({ value, onChange, stacked }: { value: Fulfilment; onChange: (v: Fulfilment) => void; stacked?: boolean }) {
  const opts: { id: Fulfilment; label: string; price: number; detail: string }[] = [
    { id: "ship", label: brand.fulfilment.shipping.label, price: brand.fulfilment.shipping.priceCents, detail: brand.fulfilment.shipping.detail },
    { id: "pickup", label: brand.fulfilment.pickup.label, price: brand.fulfilment.pickup.priceCents, detail: brand.fulfilment.pickup.detail },
  ];
  return (
    <div role="radiogroup" aria-label="Delivery" className={cn("grid gap-3", !stacked && "sm:grid-cols-2")}>
      {opts.map(o => {
        const on = value === o.id;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "relative flex min-h-[112px] flex-col items-start rounded-[22px] border p-5 text-left transition-all duration-200",
              on
                ? "border-ink bg-paper shadow-[0_14px_30px_-18px_rgba(30,29,27,.45)]"
                : "border-ink/15 bg-transparent hover:border-ink/35",
            )}
          >
            <span className="flex w-full items-baseline justify-between gap-3">
              <span className="flex items-center gap-3 text-[18px] font-semibold">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-[22px] shrink-0 place-items-center rounded-full border-2 transition-colors",
                    on ? "border-ink" : "border-ink/30",
                  )}
                >
                  <span className={cn("size-2.5 rounded-full bg-ink transition-transform duration-200", on ? "scale-100" : "scale-0")} />
                </span>
                {o.label}
              </span>
              <span className="num text-[18px] font-semibold">{o.price ? money(o.price) : "Free"}</span>
            </span>
            <span className="mt-1.5 pl-[34px] text-[16px] leading-snug text-ink-soft md:text-[18px]">{o.detail}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AddressFields({
  value,
  onChange,
  errors,
}: {
  value: AddressValues;
  onChange: (v: AddressValues) => void;
  errors: Errors;
}) {
  const set = (k: keyof AddressValues) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid grid-cols-6 gap-4">
      <Field label="Street address" error={errors.address1} className="col-span-6">
        <Input name="address1" autoComplete="address-line1" value={value.address1} onChange={set("address1")} invalid={!!errors.address1} />
      </Field>
      <Field label="Apt, suite" hint="Optional" className="col-span-6">
        <Input name="address2" autoComplete="address-line2" value={value.address2} onChange={set("address2")} />
      </Field>
      <Field label="City" error={errors.city} className="col-span-6 sm:col-span-3">
        <Input name="city" autoComplete="address-level2" value={value.city} onChange={set("city")} invalid={!!errors.city} />
      </Field>
      <Field label="State" error={errors.state} className="col-span-2 sm:col-span-1">
        <Input
          name="state"
          autoComplete="address-level1"
          maxLength={2}
          value={value.state}
          onChange={e => onChange({ ...value, state: e.target.value.toUpperCase() })}
          invalid={!!errors.state}
          className="uppercase"
        />
      </Field>
      <Field label="ZIP" error={errors.zip} className="col-span-4 sm:col-span-2">
        <Input
          name="zip"
          autoComplete="postal-code"
          inputMode="numeric"
          maxLength={10}
          value={value.zip}
          onChange={set("zip")}
          invalid={!!errors.zip}
        />
      </Field>
    </div>
  );
}
