import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { changeLocalAdminPassword, localAdminLogin } from "./localAuth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { ensureSeed } from "../seed";
import { storageGetSignedUrl } from "../storage";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { createPortSeparationMiddleware } from "./portSeparation";

async function startServer() {
  const app = express();
  const server = createServer(app);
  const port = Number(process.env.PORT || "3000");
  const adminPort = process.env.NODE_ENV === "development" && process.env.ADMIN_PORT ? Number(process.env.ADMIN_PORT) : null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  if (adminPort !== null && (!Number.isInteger(adminPort) || adminPort < 1 || adminPort > 65535 || adminPort === port)) {
    throw new Error("ADMIN_PORT must be a valid port different from PORT");
  }
  if (adminPort !== null) app.use(createPortSeparationMiddleware(port, adminPort));
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.post("/api/local-admin/login", localAdminLogin);
  app.post("/api/local-admin/change-password", changeLocalAdminPassword);
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // Uploaded piece photos, served from this origin so the WebGL showroom may read them.
  app.get(/^\/api\/piece-image\/(pieces\/[A-Za-z0-9._-]+)$/, async (req, res) => {
    try {
      const key = (req.params as unknown as string[])[0];
      const url = await storageGetSignedUrl(key);
      const upstream = await fetch(url);
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).end();
        return;
      }
      res.set("Content-Type", upstream.headers.get("content-type") ?? "application/octet-stream");
      res.set("Cache-Control", "public, max-age=86400");
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (error) {
      console.warn("[piece-image]", error);
      res.status(502).end();
    }
  });
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server, port);
  } else {
    serveStatic(app);
  }

  const adminServer = adminPort === null ? null : createServer(app);
  const onServerError = (error: Error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  };
  server.on("error", onServerError);
  adminServer?.on("error", onServerError);
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
  adminServer?.listen(adminPort!, "0.0.0.0", () => console.log(`Admin listening on port ${adminPort}`));
  ensureSeed().catch(error => console.error("[Seed] failed:", error));
}

startServer().catch(error => { console.error(error); process.exit(1); });
