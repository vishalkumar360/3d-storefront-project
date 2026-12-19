import { brand } from "@shared/brand.config";

export type Fulfilment = "ship" | "pickup";
export type OrderStatus = "received" | "packed" | "shipped" | "ready" | "picked_up" | "cancelled";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Received",
  packed: "Packed",
  shipped: "Shipped",
  ready: "Ready for pickup",
  picked_up: "Picked up",
  cancelled: "Cancelled",
};

/** The steps a customer sees on the status page, in order. */
export const STEPS: Record<Fulfilment, OrderStatus[]> = {
  ship: ["received", "packed", "shipped"],
  pickup: ["received", "packed", "ready", "picked_up"],
};

/** Same order of steps as the server (server/shop.ts NEXT_STATUS). */
export const NEXT: Record<Fulfilment, Partial<Record<OrderStatus, OrderStatus>>> = {
  ship: { received: "packed", packed: "shipped" },
  pickup: { received: "packed", packed: "ready", ready: "picked_up" },
};

export const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  packed: "Mark packed",
  shipped: "Mark shipped",
  ready: "Ready for pickup",
  picked_up: "Mark picked up",
};

export const OPEN_STATUSES: OrderStatus[] = ["received", "packed", "ready"];

type Stamps = {
  createdAt: Date | string;
  packedAt?: Date | string | null;
  shippedAt?: Date | string | null;
  readyAt?: Date | string | null;
  pickedUpAt?: Date | string | null;
  cancelledAt?: Date | string | null;
};

export function stepTime(o: Stamps, s: OrderStatus): Date | string | null {
  switch (s) {
    case "received":
      return o.createdAt;
    case "packed":
      return o.packedAt ?? null;
    case "shipped":
      return o.shippedAt ?? null;
    case "ready":
      return o.readyAt ?? null;
    case "picked_up":
      return o.pickedUpAt ?? null;
    case "cancelled":
      return o.cancelledAt ?? null;
  }
}

export function trackingHref(number?: string | null) {
  const tpl = brand.fulfilment.shipping.trackingUrl;
  if (!number || !tpl) return null;
  return tpl.replace("{tracking}", encodeURIComponent(number.replace(/\s+/g, "")));
}

export function shippingCents(f: Fulfilment) {
  return f === "ship" ? brand.fulfilment.shipping.priceCents : brand.fulfilment.pickup.priceCents;
}

export function paymentLine(f: Fulfilment) {
  return f === "ship" ? brand.payment.ship : brand.payment.pickup;
}
