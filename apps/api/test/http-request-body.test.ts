import { Readable } from "node:stream";
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from "node:http";

import { describe, expect, it, vi } from "vitest";

import { handleRequest } from "../src/http.js";

describe("HTTP request body handling", () => {
  it("keeps tokens, query strings and bodies out of the actual HTTP log", async () => {
    const output = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const response = await handleJsonRequest({
        method: "POST",
        url: "/unknown?searchQuery=PRIVATE_LOCATION",
        body: "{PRIVATE_BODY",
        headers: { authorization: "Bearer PRIVATE_TOKEN" }
      });
      expect(response.statusCode).toBe(400);
      expect(errors).not.toHaveBeenCalled();
      expect(output).toHaveBeenCalledTimes(1);
      const line = output.mock.calls[0];
      expect(line).toHaveLength(1);
      expect(JSON.stringify(line)).not.toContain("PRIVATE_");
      expect(JSON.parse(String(line?.[0]))).toMatchObject({
        event: "request.completed",
        level: "warn",
        status: 400,
        service: "tasteapp-api"
      });
    } finally {
      output.mockRestore();
      errors.mockRestore();
    }
  });

  it("requires authentication on actual Menu Item HTTP routes", async () => {
    for (const request of [
      { method: "POST", url: "/v1/catalog/menu-items", body: "{}" },
      {
        method: "POST",
        url: "/v1/catalog/menu-items/00000000-0000-4000-8000-000000000001/locations",
        body: "{}"
      },
      { method: "GET", url: "/v1/catalog/menu-items/suggestions?q=ramen", body: "" }
    ]) {
      const response = await handleJsonRequest({ ...request, headers: {} });
      expect(response).toEqual({ statusCode: 401, body: { error: "Authentication required" } });
    }
  });

  it("enforces authentication and JSON parsing on real Dish Review HTTP methods", async () => {
    const path = "/v1/dish-reviews";
    const review = `${path}/00000000-0000-4000-8000-000000000001`;
    for (const entry of [
      { method: "POST", url: path, body: "" },
      { method: "PATCH", url: review, body: "{}" },
      { method: "DELETE", url: review, body: "" },
      { method: "GET", url: `${path}/mine`, body: "" }
    ]) {
      expect(await handleJsonRequest({ ...entry, headers: {} })).toMatchObject({ statusCode: 401 });
    }
    expect(
      await handleJsonRequest({ method: "PATCH", url: review, body: "{invalid", headers: {} })
    ).toMatchObject({ statusCode: 400 });
  });

  it("rejects oversized JSON request bodies before routing", async () => {
    const response = await handleJsonRequest({
      body: "x".repeat(65_537),
      headers: {},
      method: "POST",
      url: "/v1/catalog/submissions"
    });

    expect(response).toEqual({
      body: {
        error: "Request body too large"
      },
      statusCode: 413
    });
  });

  it("rejects malformed JSON request bodies as client input", async () => {
    const response = await handleJsonRequest({
      body: "{not valid json",
      headers: {},
      method: "POST",
      url: "/v1/catalog/submissions"
    });

    expect(response).toEqual({
      body: {
        error: "Invalid JSON request body"
      },
      statusCode: 400
    });
  });
});

type JsonRequestOptions = {
  body: string;
  headers: IncomingHttpHeaders;
  method: string;
  url: string;
};

type CapturedJsonResponse = {
  body: unknown;
  statusCode: number;
};

function handleJsonRequest(options: JsonRequestOptions): Promise<CapturedJsonResponse> {
  // The handler test supplies only the IncomingMessage fields it reads.
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
  const request = Readable.from(options.body ? [options.body] : []) as IncomingMessage;
  request.headers = options.headers;
  request.method = options.method;
  request.url = options.url;

  let statusCode = 0;

  return new Promise((resolve) => {
    // The handler test captures the response methods it calls.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    const response = {
      end: (body: string) => {
        resolve({
          body: JSON.parse(body) as unknown,
          statusCode
        });
      },
      writeHead: (nextStatusCode: number) => {
        statusCode = nextStatusCode;
      }
    } as ServerResponse;

    handleRequest(request, response);
  });
}

it("does not cache or log device coordinates on the HTTP response", async () => {
  const output = vi.spyOn(console, "log").mockImplementation(() => undefined);
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    // The test supplies only the IncomingMessage fields read by the handler.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    const request = Readable.from([
      '{"status":"granted","point":{"latitude":12.34567,"longitude":-98.76543}}'
    ]) as IncomingMessage;
    request.headers = {};
    request.method = "POST";
    request.url = "/v1/discovery/device-area";
    const headers = await new Promise<IncomingHttpHeaders>((resolve) => {
      const response = {
        writeHead: (_status: number, value: IncomingHttpHeaders) => {
          resolve(value);
        },
        end: vi.fn()
      } as unknown as ServerResponse;
      handleRequest(request, response);
    });
    expect(headers["cache-control"]).toBe("no-store");
    expect(JSON.stringify(output.mock.calls)).not.toContain("12.34567");
    expect(JSON.stringify(errors.mock.calls)).not.toContain("98.76543");
  } finally {
    output.mockRestore();
    errors.mockRestore();
  }
});

it("never caches malformed or oversized device-area request errors", async () => {
  for (const body of ["{invalid", "x".repeat(65_537)]) {
    // The handler reads only these IncomingMessage fields.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
    const request = Readable.from([body]) as IncomingMessage;
    request.headers = {};
    request.method = "POST";
    request.url = "/v1/discovery/device-area";
    const headers = await new Promise<IncomingHttpHeaders>((resolve) => {
      const response = {
        writeHead: (_status: number, value: IncomingHttpHeaders) => {
          resolve(value);
        },
        end: vi.fn()
      } as unknown as ServerResponse;
      handleRequest(request, response);
    });
    expect(headers["cache-control"]).toBe("no-store");
  }
});
