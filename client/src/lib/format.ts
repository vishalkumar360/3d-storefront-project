import { currency } from "@shared/brand.config";

/** Indian currency and date formatting helpers. */

export const money = (cents: number, opts: { whole?: boolean } = {}) => {
  const whole = opts.whole ?? cents % 100 === 0;
  return (cents / 100).toLocaleString(currency.locale, {
    style: "currency",
    currency: currency.code,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  });
};

/** Always two decimals, for totals. */
export const money2 = (cents: number) =>
  (cents / 100).toLocaleString(currency.locale, { style: "currency", currency: currency.code });

const toDate = (d: Date | string | number) => (d instanceof Date ? d : new Date(d));

/** Tue, 11/25 */
export const shortDate = (d: Date | string | number) => {
  const x = toDate(d);
  const wd = x.toLocaleDateString("en-US", { weekday: "short" });
  return `${wd}, ${x.getMonth() + 1}/${x.getDate()}`;
};

/** 2:30 pm */
export const time = (d: Date | string | number) => {
  const x = toDate(d);
  let h = x.getHours();
  const m = x.getMinutes();
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, "0")} ${ap}`;
};

/** Tue, 11/25 · 2:30 pm */
export const stamp = (d: Date | string | number) => `${shortDate(d)} · ${time(d)}`;

const FRACTIONS: [number, string][] = [
  [0.125, "⅛"],
  [0.25, "¼"],
  [0.375, "⅜"],
  [0.5, "½"],
  [0.625, "⅝"],
  [0.75, "¾"],
  [0.875, "⅞"],
];

/** 25.5 → "25½" */
export const inchesNumber = (n: number) => {
  const whole = Math.floor(n + 1e-6);
  const frac = n - whole;
  if (frac < 0.06) return `${whole}`;
  const [, glyph] = FRACTIONS.reduce((best, f) => (Math.abs(f[0] - frac) < Math.abs(best[0] - frac) ? f : best));
  return whole ? `${whole}${glyph}` : glyph;
};

export const inches = (n: number) => `${inchesNumber(n)} in`;

/** Formats a typed phone number as (555) 010-0142 when it has 10 digits. */
export const prettyPhone = (s: string) => {
  const d = s.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (d.length !== 10) return s;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};
