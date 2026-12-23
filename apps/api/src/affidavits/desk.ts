import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { Effect, Layer, Schema } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { parseCli } from "../cli.ts";
import { DatabaseLive } from "../db/database.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { parseAmountSum } from "./amount.ts";
import {
  checkDesk,
  DeskCheck,
  DeskEntry,
  listDesk,
  loadDesk,
  readDeskPdf,
  saveDesk,
} from "./desk-store.ts";
import { ReviewError } from "./review-cli.ts";

const COOKIE = "affidavit_desk";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const pageRoot = fileURLToPath(new URL("./desk/", import.meta.url));
const pdfjsRoot = path.dirname(fileURLToPath(import.meta.resolve("pdfjs-dist/package.json")));

const HEADERS = {
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "content-security-policy":
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; " +
    "connect-src 'self'; style-src 'self'; font-src data: blob:; img-src data: blob:; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
};

export const sameKey = (given: string | undefined, key: string): boolean => {
  const a = Buffer.from(given ?? "");
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
};

export const sameOrigin = (headers: Readonly<Record<string, string | undefined>>): boolean => {
  const { origin, host } = headers;
  if (origin === undefined || host === undefined) return false;
  return URL.canParse(origin) && new URL(origin).host === host;
};

export const parseDeskArgs = (args: ReadonlyArray<string>) => {
  let host = "127.0.0.1";
  let port = 4300;
  for (let i = 0; i < args.length; i += 2) {
    const [flag, value] = [args[i]!, args[i + 1]];
    if (flag !== "--port" && flag !== "--host") throw new Error(`unknown option ${flag}`);
    if (value === undefined || value.startsWith("--")) throw new Error(`${flag} needs a value`);
    if (flag === "--host") host = value;
    else port = Number(value);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("--port needs a port number");
  }
  return { host, port };
};

const plain = (text: string, status: number) =>
  HttpServerResponse.text(text, { status, headers: HEADERS });

const json = (body: unknown, status = 200) =>
  HttpServerResponse.jsonUnsafe(body, { status, headers: HEADERS });

const file = (root: string, name: string) =>
  Effect.promise(() => readFile(path.join(root, name)).catch(() => null)).pipe(
    Effect.map((bytes) =>
      bytes === null
        ? plain("Not found", 404)
        : HttpServerResponse.uint8Array(new Uint8Array(bytes), {
            contentType: CONTENT_TYPES[path.extname(name)] ?? "application/octet-stream",
            headers: HEADERS,
          }),
    ),
  );

const candidacyParam = Effect.gen(function* () {
  const { id } = yield* HttpRouter.params;
  if (id === undefined || !UUID.test(id)) {
    return yield* new ReviewError({ message: "not a candidacy id" });
  }
  return id;
});

const deskRoutes = (key: string) => {
  const guarded = <E, R>(handler: Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      if (!sameKey(request.cookies[COOKIE], key)) {
        return plain("Open the address the affidavit desk printed when it started.", 403);
      }
      if (request.method !== "GET" && !sameOrigin(request.headers)) {
        return plain("Wrong origin", 403);
      }
      return yield* handler.pipe(
        Effect.catchIf(
          (error) => error instanceof ReviewError,
          (error) => Effect.succeed(json({ error: error.message }, 409)),
        ),
        Effect.catchIf(Schema.isSchemaError, () =>
          Effect.succeed(json({ error: "a figure, page or text is missing or out of range" }, 400)),
        ),
        Effect.tapCause((cause) => Effect.logError("Affidavit desk request failed", cause)),
      );
    });

  return Layer.mergeAll(
    HttpRouter.add(
      "GET",
      "/",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        const given = new URL(request.url, "http://desk").searchParams.get("key");
        if (given === null) return yield* guarded(file(pageRoot, "index.html"));
        if (!sameKey(given, key)) return plain("Wrong key", 403);
        return HttpServerResponse.setCookieUnsafe(
          HttpServerResponse.redirect("/", { headers: HEADERS }),
          COOKIE,
          key,
          { httpOnly: true, sameSite: "strict", path: "/" },
        );
      }),
    ),
    HttpRouter.add("GET", "/desk.js", guarded(file(pageRoot, "desk.js"))),
    HttpRouter.add("GET", "/desk.css", guarded(file(pageRoot, "desk.css"))),
    HttpRouter.add("GET", "/pdfjs/pdf.mjs", guarded(file(pdfjsRoot, "build/pdf.min.mjs"))),
    HttpRouter.add(
      "GET",
      "/pdfjs/pdf.worker.mjs",
      guarded(file(pdfjsRoot, "build/pdf.worker.min.mjs")),
    ),
    HttpRouter.add(
      "GET",
      "/pdfjs/wasm/:name",
      guarded(
        Effect.flatMap(HttpRouter.params, ({ name }) =>
          /^[\w-]+\.(?:wasm|js)$/.test(name ?? "")
            ? file(pdfjsRoot, `wasm/${name}`)
            : Effect.succeed(plain("Not found", 404)),
        ),
      ),
    ),
    HttpRouter.add("GET", "/api/queue", guarded(Effect.map(listDesk, (rows) => json(rows)))),
    HttpRouter.add(
      "GET",
      "/api/amount",
      guarded(
        Effect.map(HttpServerRequest.HttpServerRequest, (request) =>
          json({
            rupees: parseAmountSum(
              new URL(request.url, "http://desk").searchParams.get("text") ?? "",
            ),
          }),
        ),
      ),
    ),
    HttpRouter.add(
      "GET",
      "/api/affidavits/:id",
      guarded(
        candidacyParam.pipe(
          Effect.flatMap(loadDesk),
          Effect.map((row) => json(row)),
        ),
      ),
    ),
    HttpRouter.add(
      "GET",
      "/api/affidavits/:id/pdf",
      guarded(
        candidacyParam.pipe(
          Effect.flatMap(readDeskPdf),
          Effect.map((bytes) =>
            HttpServerResponse.uint8Array(bytes, {
              contentType: "application/pdf",
              headers: HEADERS,
            }),
          ),
        ),
      ),
    ),
    HttpRouter.add(
      "POST",
      "/api/affidavits/:id",
      guarded(
        Effect.gen(function* () {
          const id = yield* candidacyParam;
          yield* saveDesk(id, yield* HttpServerRequest.schemaBodyJson(DeskEntry));
          return json({ saved: true });
        }),
      ),
    ),
    HttpRouter.add(
      "POST",
      "/api/affidavits/:id/check",
      guarded(
        Effect.gen(function* () {
          const id = yield* candidacyParam;
          return json(yield* checkDesk(id, yield* HttpServerRequest.schemaBodyJson(DeskCheck)));
        }),
      ),
    ),
  );
};

export const USAGE = `Usage: pnpm --filter @team-republic/api affidavits:desk [options]

Opens the affidavit desk: a private page that shows each imported affidavit PDF
next to a form for its assets, liabilities, education and criminal cases. The
amounts are typed a second time, without seeing the first entry, before a row
counts as verified. It prints an address with a one-time key; without that key
the page answers nothing.

Options:
  --port N    port to listen on (default 4300)
  --host H    address to listen on (default 127.0.0.1, this machine only)
  -h, --help  show this help`;

if (import.meta.main) {
  const options = parseCli(USAGE, parseDeskArgs);
  if (options !== null) {
    const key = randomBytes(24).toString("base64url");
    console.log(`Affidavit desk: http://127.0.0.1:${options.port}/?key=${key}`);
    Layer.launch(
      HttpRouter.serve(deskRoutes(key)).pipe(
        Layer.provide(NodeHttpServer.layer(createServer, options)),
        Layer.provide([ObjectStorageLive, DatabaseLive]),
      ),
    ).pipe(NodeRuntime.runMain);
  }
}
