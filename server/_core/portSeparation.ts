import type { Request, RequestHandler } from "express";

type PortAccess = "allow" | "not-found" | "redirect-to-shop";

function isAdminOnlyPath(pathname: string) {
  const path = pathname.toLowerCase();
  return (
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/api/local-admin" ||
    path.startsWith("/api/local-admin/") ||
    path.startsWith("/api/trpc/admin.") ||
    path.startsWith("/api/trpc/auth.") ||
    path.startsWith("/api/trpc/system.notifyowner")
  );
}

function isShopPagePath(pathname: string) {
  const path = pathname.toLowerCase();
  return path === "/" || path === "/checkout" || path.startsWith("/r/");
}

export function getPortAccess(port: number | undefined, pathname: string, shopPort: number, adminPort: number): PortAccess {
  if (port === shopPort && isAdminOnlyPath(pathname)) return "not-found";
  if (port === adminPort && isShopPagePath(pathname)) return "redirect-to-shop";
  return "allow";
}

export function createPortSeparationMiddleware(shopPort: number, adminPort: number): RequestHandler {
  return (req, res, next) => {
    const access = getPortAccess(req.socket.localPort, req.path, shopPort, adminPort);
    if (access === "not-found") {
      res.status(404).end();
      return;
    }
    if (access === "redirect-to-shop") {
      const path = (req as Request).originalUrl;
      res.redirect(302, `http://localhost:${shopPort}${path}`);
      return;
    }
    next();
  };
}
