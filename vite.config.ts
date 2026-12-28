import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import { mockApiPlugin } from "./mock/plugin.ts";

export default defineConfig(({ mode }) => {
  const apiUrl = loadEnv(mode, ".", "API_").API_URL || "http://127.0.0.1:8000";

  return {
    // Vite rebuilds its cache when the mode changes. Separate caches keep a running dashboard
    // and the browser tests, which use the mock, out of each other's way.
    cacheDir: mode === "mock" ? "node_modules/.vite-mock" : undefined,
    // `npm run start:mock` answers API requests here, before they reach the proxy below.
    plugins: [react(), mode === "mock" && mockApiPlugin()],
    server: {
      // Listen on the local network too, so phones and other computers can open the dashboard.
      host: true,
      // The browser sends API requests to this server, which passes them on. On another device,
      // "localhost" would mean that device, and the API only allows pages opened on localhost.
      proxy: {
        "/telemetry": {
          target: apiUrl,
          configure(proxy) {
            // Answer in the API's own error format, so the page can say what is wrong.
            proxy.on("error", (_error, _request, response) => {
              if (!("writeHead" in response) || response.headersSent) return;
              const detail = `Can't reach the telemetry API at ${apiUrl}. Check that it is running.`;
              response.writeHead(502, { "Content-Type": "application/json" });
              response.end(JSON.stringify({ detail }));
            });
          },
        },
      },
    },
    test: {
      include: ["{src,mock}/**/*.test.{ts,tsx}"], // e2e/ belongs to Playwright
      environment: "happy-dom",
      env: { VITE_LOG_LEVEL: "silent" }, // keeps expected failures out of the test output
      setupFiles: "./src/test-setup.ts",
    },
  };
});
