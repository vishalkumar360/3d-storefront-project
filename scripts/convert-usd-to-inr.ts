import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { appMeta, orderItems, orders, pieces } from "../drizzle/schema";
import { getDb } from "../server/db";

const MIGRATION_KEY = "currency-usd-to-inr-94";

async function convertPrices() {
  const db = await getDb();
  if (!db) throw new Error("DATABASE_URL is required to convert existing prices");

  try {
    const [marker] = await db.select().from(appMeta).where(eq(appMeta.key, MIGRATION_KEY)).limit(1);
    if (marker) {
      console.log("USD-to-INR conversion already applied; no rows changed.");
      return;
    }

    await db.transaction(async tx => {
      const [existingMarker] = await tx.select().from(appMeta).where(eq(appMeta.key, MIGRATION_KEY)).limit(1);
      if (existingMarker) return;

      await tx.update(pieces).set({ priceCents: sql`${pieces.priceCents} * 94` });
      await tx.update(orderItems).set({ priceCents: sql`${orderItems.priceCents} * 94` });
      await tx.update(orders).set({
        subtotalCents: sql`${orders.subtotalCents} * 94`,
        shippingCents: sql`${orders.shippingCents} * 94`,
        totalCents: sql`${orders.totalCents} * 94`,
      });
      await tx.insert(appMeta).values({ key: MIGRATION_KEY, value: "USD_TO_INR_RATE_94" });
    });
    console.log("Converted existing piece and order amounts from USD to INR at ₹94 per USD.");
  } finally {
    await db.$client.end();
  }
}

convertPrices().catch(error => {
  console.error("[Currency conversion] Failed:", error);
  process.exitCode = 1;
});
