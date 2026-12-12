import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { ElectionRpcs, RPC_PATH } from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/http";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { createServer } from "node:http";
import { ApiConfig } from "./config.ts";
import { DatabaseLive } from "./db/database.ts";
import { ElectionRepositoryDrizzle } from "./elections/repository-drizzle.ts";
import { ElectionRpcsLive } from "./elections/rpc-handlers.ts";
import { PhotoRoutesLive } from "./http/photo-routes.ts";
import { PhotoRepositoryDrizzle } from "./photos/repository-drizzle.ts";
import { ObjectStorageLive } from "./storage/object-storage.ts";
import { TelemetryLive } from "./telemetry.ts";

const RpcRoutes = RpcServer.layerHttp({
  group: ElectionRpcs,
  path: RPC_PATH,
  protocol: "http",
}).pipe(Layer.provide([ElectionRpcsLive, RpcSerialization.layerJson]));

const HealthRoute = HttpRouter.add(
  "GET",
  "/health",
  Effect.succeed(HttpServerResponse.jsonUnsafe({ status: "ok" })),
);

const Routes = Layer.unwrap(
  Effect.gen(function* () {
    const api = yield* ApiConfig;
    return Layer.mergeAll(
      RpcRoutes,
      HealthRoute,
      PhotoRoutesLive,
      HttpRouter.cors({ allowedOrigins: api.corsOrigins }),
    );
  }),
);

const ServerLive = Layer.unwrap(
  Effect.gen(function* () {
    const api = yield* ApiConfig;
    return NodeHttpServer.layer(createServer, { port: api.port });
  }),
);

const AppLive = HttpRouter.serve(Routes).pipe(
  Layer.provide(ServerLive),
  Layer.provide([ElectionRepositoryDrizzle, PhotoRepositoryDrizzle, ObjectStorageLive]),
  Layer.provide(DatabaseLive),
  Layer.provide(TelemetryLive),
);

Layer.launch(AppLive).pipe(NodeRuntime.runMain);
