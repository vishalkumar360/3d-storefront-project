import { describe, expect, it } from "vitest";
import { hashLocalPassword, isLocalBrowserRequest, localAdminAuthEnabled, verifyLocalPasswordHash } from "./localAuth";

describe("local development owner sign-in", () => {
  it("is disabled outside development or without local credentials", () => {
    const configured = {
      NODE_ENV: "development",
      LOCAL_ADMIN_PASSWORD: "Vishal",
      MANUS_PROJECT_ID: "local",
      MANUS_JWT_SECRET: "secret",
    };
    expect(localAdminAuthEnabled(configured)).toBe(true);
    expect(localAdminAuthEnabled({ ...configured, NODE_ENV: "production" })).toBe(false);
    expect(localAdminAuthEnabled({ ...configured, LOCAL_ADMIN_PASSWORD: "" })).toBe(false);
  });

  it("hashes new local passwords and verifies them without storing plaintext", () => {
    const encoded = hashLocalPassword("new-local-password");
    expect(encoded).not.toContain("new-local-password");
    expect(verifyLocalPasswordHash("new-local-password", encoded)).toBe(true);
    expect(verifyLocalPasswordHash("wrong-password", encoded)).toBe(false);
  });

  it("accepts only same-origin localhost requests from a loopback client", () => {
    const request = (remoteAddress: string, host: string, origin: string) =>
      ({
        socket: { remoteAddress },
        headers: { host, origin },
      }) as Parameters<typeof isLocalBrowserRequest>[0];

    expect(isLocalBrowserRequest(request("::1", "localhost:3000", "http://localhost:3000"))).toBe(true);
    expect(isLocalBrowserRequest(request("::ffff:127.0.0.1", "127.0.0.1:3000", "http://127.0.0.1:3000"))).toBe(true);
    expect(isLocalBrowserRequest(request("203.0.113.8", "localhost:3000", "http://localhost:3000"))).toBe(false);
    expect(isLocalBrowserRequest(request("::1", "localhost:3000", "http://attacker.example"))).toBe(false);
  });
});
