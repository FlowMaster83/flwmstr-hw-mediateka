import type { Router } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";
import { authRouter } from "../auth/auth.router.ts";
import { mediaRouter } from "../media/media.router.ts";
import { openApiDocument } from "./docs.router.ts";

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

// Mount paths as in `src/app.ts`.
const MOUNTED_ROUTERS: [prefix: string, router: Router][] = [
  ["/auth", authRouter],
  ["/media", mediaRouter],
];

// One entry per operation, like "GET /media/{id}".
function operationKey(method: string, path: string): string {
  const openApiPath = path.replace(/:(\w+)/g, "{$1}").replace(/\/$/, "");
  return `${method.toUpperCase()} ${openApiPath}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function appOperations(): string[] {
  const operations: string[] = [];
  for (const [prefix, router] of MOUNTED_ROUTERS) {
    for (const layer of router.stack as unknown[]) {
      if (!isRecord(layer) || !isRecord(layer["route"])) {
        continue;
      }
      const { path, methods } = layer["route"];
      if (typeof path !== "string" || !isRecord(methods)) {
        continue;
      }
      for (const method of Object.keys(methods)) {
        operations.push(operationKey(method, `${prefix}${path}`));
      }
    }
  }
  return operations;
}

function documentedOperations(document: unknown): string[] {
  const paths = isRecord(document) ? document["paths"] : undefined;
  if (!isRecord(paths)) {
    return [];
  }
  return Object.entries(paths).flatMap(([path, item]) =>
    isRecord(item)
      ? Object.keys(item)
          .filter((key) => HTTP_METHODS.includes(key))
          .map((method) => operationKey(method, path))
      : [],
  );
}

function findMismatches(app: string[], documented: string[]) {
  return {
    notDocumented: app.filter((key) => !documented.includes(key)),
    notInApp: documented.filter((key) => !app.includes(key)),
  };
}

describe("docs/openapi.yaml", () => {
  it("describes every route of the app and no other route", () => {
    const mismatches = findMismatches(
      appOperations(),
      documentedOperations(openApiDocument),
    );

    expect(mismatches).toEqual({ notDocumented: [], notInApp: [] });
  });

  it("finds the routes of the app", () => {
    expect(appOperations()).toContain("GET /media/{id}");
  });
});

describe("GET /docs", () => {
  it("redirects to /docs/", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(301);
    expect(res.headers["location"]).toBe("/docs/");
  });

  it("shows the page without a session", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.text).toContain("Swagger UI");
  });

  it("does not serve the description file", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(404);
  });
});

describe("route comparison", () => {
  it("reports a route that is not described", () => {
    const mismatches = findMismatches(
      ["GET /media", "POST /media"],
      ["GET /media"],
    );

    expect(mismatches.notDocumented).toEqual(["POST /media"]);
  });

  it("reports a described route that the app does not have", () => {
    const mismatches = findMismatches(["GET /media"], ["GET /media", "GET /x"]);

    expect(mismatches.notInApp).toEqual(["GET /x"]);
  });

  it("treats :id and {id} as the same path", () => {
    expect(operationKey("get", "/media/:id")).toBe("GET /media/{id}");
  });
});
