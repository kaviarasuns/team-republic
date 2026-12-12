# Workarounds for platform behaviour we depend on

Each of these looks removable and is not:

- **MapLibre worker** (`election-map.tsx`). MapLibre looks for its worker next to its own module, which Vite moves, so the worker 404s and no map draws. We pass the real URL with `setWorkerUrl`, imported as `?worker&url` so Vite emits a `.js` file: a plain `?url` keeps `.mjs`, which some servers send as `application/octet-stream`, and the browser then refuses the module worker in production only.
- **MapLibre container.** Its stylesheet sets `position: relative` on the map element, which cancels `absolute inset-0` and leaves it 0 px tall, so an outer box positions and the map element only fills it.
- **Dev proxy** (`apps/web/vite.config.ts`). The browser calls the API on the page's own origin, so dev needs no CORS and auth cookies stay first-party. Effect's RPC client posts to `${url}/`, so the proxy matches the trailing slash too.
- **Better Auth** needs a promise-based Drizzle instance, so it gets its own pool over the same schema.
- **Repository reads** are infallible to callers; a database failure is a defect (`Effect.orDie`).
- **Postgres bind parameters** are capped, so id lists are capped at 5000 (a constituency never comes near).
- **pdfjs** takes ownership of the buffer it is given, so it gets a copy.
- **Symbol lookups** use own keys only, so a name like "constructor" cannot find `Object.prototype`'s.
- **Object storage.** Local stores (SeaweedFS) create the bucket on start; on AWS it is provisioned out of band.
- **Public API vs RPC.** Documented HTTP routes are for outsiders; our apps use Effect RPC.
