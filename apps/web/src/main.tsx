import { RegistryContext, scheduleTask } from "@effect/atom-react";
import { configureApiBaseUrl, ElectionClient } from "@team-republic/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PageCrashed, PageNotFound } from "./components/page-problem.tsx";
import { LocaleProvider } from "./lib/locale.tsx";
import { routeTree } from "./routeTree.gen";
import "./styles.css";

configureApiBaseUrl(import.meta.env.VITE_API_URL ?? window.location.origin);

const KEEP_LEFT_PAGES_MS = 10 * 60 * 1000;

const registry = AtomRegistry.make({
  scheduleTask,
  defaultIdleTTL: KEEP_LEFT_PAGES_MS,
  timeoutResolution: 60 * 1000,
});
registry.mount(ElectionClient.runtime);

const router = createRouter({
  routeTree,
  context: {
    startLoading: (...atoms) => {
      for (const atom of atoms) registry.mount(atom)();
    },
  },
  defaultNotFoundComponent: PageNotFound,
  defaultErrorComponent: PageCrashed,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("Root element #root not found");
}

createRoot(rootEl).render(
  <StrictMode>
    <RegistryContext.Provider value={registry}>
      <LocaleProvider>
        <RouterProvider router={router} />
      </LocaleProvider>
    </RegistryContext.Provider>
  </StrictMode>,
);
