import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { appMeta } from "../../drizzle/schema";
import { COOKIE_NAME } from "../../shared/const";
import { getDb, upsertUser } from "../db";
import { sdk } from "./sdk";

const LOCAL_ADMIN_ID = "local-development-owner";
const LOCAL_PASSWORD_HASH_KEY = "local-admin-password-hash";
const LOCAL_SESSION_MS = 8 * 60 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

export function localAdminAuthEnabled(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.NODE_ENV === "development" &&
    (env.LOCAL_ADMIN_PASSWORD?.length ?? 0) > 0 &&
    (env.LOCAL_ADMIN_PASSWORD?.length ?? 0) <= PASSWORD_MAX_LENGTH &&
    !!env.MANUS_PROJECT_ID &&
    !!env.MANUS_JWT_SECRET
  );
}

export function hashLocalPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyLocalPasswordHash(password: string, encoded: string) {
  const [algorithm, salt, hash] = encoded.split("$");
  if (algorithm !== "scrypt" || !salt || !hash || !/^[a-f0-9]{128}$/i.test(hash)) return false;
  const actual = scryptSync(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hash, "hex"));
}

function constantTimeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

async function passwordIsValid(password: string, db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  const [record] = await db.select().from(appMeta).where(eq(appMeta.key, LOCAL_PASSWORD_HASH_KEY)).limit(1);
  if (record) return verifyLocalPasswordHash(password, record.value);
  return constantTimeEqual(password, process.env.LOCAL_ADMIN_PASSWORD ?? "");
}

function isLoopback(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "::1" || host === "127.0.0.1";
}

export function isLocalBrowserRequest(req: Pick<Request, "headers" | "socket">) {
  const remoteAddress = req.socket.remoteAddress ?? "";
  const isLoopbackClient =
    remoteAddress === "::1" ||
    remoteAddress === "127.0.0.1" ||
    remoteAddress.startsWith("127.") ||
    remoteAddress.startsWith("::ffff:127.");
  if (!isLoopbackClient) return false;

  const host = req.headers.host;
  const origin = req.headers.origin;
  if (typeof host !== "string" || typeof origin !== "string") return false;
  try {
    const hostUrl = new URL(`http://${host}`);
    const originUrl = new URL(origin);
    return isLoopback(hostUrl.hostname) && originUrl.origin === hostUrl.origin && isLoopback(originUrl.hostname);
  } catch {
    return false;
  }
}

export async function localAdminLogin(req: Request, res: Response) {
  if (!localAdminAuthEnabled()) {
    res.status(404).json({ error: "Local sign-in is disabled" });
    return;
  }
  if (!isLocalBrowserRequest(req)) {
    res.status(403).json({ error: "Local sign-in is only available from this computer" });
    return;
  }

  const supplied = typeof req.body?.password === "string" ? req.body.password : "";
  try {
    const db = await getDb();
    if (!db) throw new Error("Database is not available");
    if (!(await passwordIsValid(supplied, db))) {
      res.status(401).json({ error: "Incorrect local owner password" });
      return;
    }

    await upsertUser({
      openId: LOCAL_ADMIN_ID,
      name: "Local Owner",
      email: null,
      loginMethod: "local-development",
      role: "admin",
      lastSignedIn: new Date(),
    });
    const token = await sdk.createSessionToken(LOCAL_ADMIN_ID, {
      name: "Local Owner",
      expiresInMs: LOCAL_SESSION_MS,
    });
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      path: "/",
      sameSite: "lax",
      secure: false,
      maxAge: LOCAL_SESSION_MS,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error("[Local Auth] Sign-in failed", error);
    res.status(500).json({ error: "Could not sign in locally. Check the database and local auth settings." });
  }
}

export async function changeLocalAdminPassword(req: Request, res: Response) {
  if (!localAdminAuthEnabled()) {
    res.status(404).json({ error: "Local password changes are disabled" });
    return;
  }
  if (!isLocalBrowserRequest(req)) {
    res.status(403).json({ error: "Local password changes are only available from this computer" });
    return;
  }

  const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  if (currentPassword.length > PASSWORD_MAX_LENGTH) {
    res.status(400).json({ error: "Current password must be 128 characters or fewer" });
    return;
  }
  if (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > PASSWORD_MAX_LENGTH) {
    res.status(400).json({ error: "New password must be between 8 and 128 characters" });
    return;
  }

  try {
    let user;
    try {
      user = await sdk.authenticateRequest(req);
    } catch {
      res.status(401).json({ error: "Sign in again before changing the local password" });
      return;
    }
    if (user.role !== "admin" || user.openId !== LOCAL_ADMIN_ID) {
      res.status(403).json({ error: "Only the local owner can change this password" });
      return;
    }
    const db = await getDb();
    if (!db) throw new Error("Database is not available");
    if (!(await passwordIsValid(currentPassword, db))) {
      res.status(401).json({ error: "Current password is incorrect" });
      return;
    }

    const encodedPassword = hashLocalPassword(newPassword);
    await db
      .insert(appMeta)
      .values({ key: LOCAL_PASSWORD_HASH_KEY, value: encodedPassword })
      .onDuplicateKeyUpdate({ set: { value: encodedPassword } });
    res.json({ ok: true });
  } catch (error) {
    console.error("[Local Auth] Password change failed", error);
    res.status(500).json({ error: "Could not change the local password. Try signing in again." });
  }
}
