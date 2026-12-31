import { verifyToken } from "@clerk/backend";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getClerkAuthContextFromAuthorization } from "../src/clerk-auth.js";

vi.mock("@clerk/backend", () => ({ verifyToken: vi.fn() }));
const verify = vi.mocked(verifyToken);
const secret = "synthetic-clerk-key";
const claims = {
  __raw: "fixture-token",
  iss: "https://fixture.example",
  sid: "fixture-session",
  nbf: 1,
  iat: 1,
  exp: 9999999999,
  v: 2 as const
};

describe("Clerk authentication boundary", () => {
  beforeEach(() => verify.mockReset());

  it("rejects missing and malformed authorization without contacting Clerk", async () => {
    for (const header of [undefined, "Basic token", "Bearer", []]) {
      expect(await getClerkAuthContextFromAuthorization(header, secret)).toBeNull();
    }
    expect(await getClerkAuthContextFromAuthorization("Bearer token", undefined)).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it("rejects invalid verification and expired or missing subject claims", async () => {
    verify.mockRejectedValueOnce(new Error("internal provider detail"));
    expect(await getClerkAuthContextFromAuthorization("Bearer token", secret)).toBeNull();
    verify.mockResolvedValueOnce({ ...claims, sub: "" });
    expect(await getClerkAuthContextFromAuthorization("Bearer token", secret)).toBeNull();
  });

  it("accepts only the authenticated subject and optional profile claims", async () => {
    verify.mockResolvedValueOnce({
      ...claims,
      sub: "fixture-subject",
      name: "Diner",
      email: "diner@example.com"
    });
    expect(await getClerkAuthContextFromAuthorization(["Bearer token"], secret)).toEqual({
      provider: "clerk",
      providerSubject: "fixture-subject",
      displayName: "Diner",
      email: "diner@example.com"
    });
    verify.mockResolvedValueOnce({ ...claims, sub: "fixture-subject" });
    expect(await getClerkAuthContextFromAuthorization("Bearer token", secret)).toEqual({
      provider: "clerk",
      providerSubject: "fixture-subject",
      displayName: null,
      email: null
    });
  });
});
