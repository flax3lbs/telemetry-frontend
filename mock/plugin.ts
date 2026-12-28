import type { Plugin } from "vite";
import { createMockApi } from "./api.ts";
import { sampleData } from "./sample-data.ts";

/** Long enough to see the loading states, which a local API would make too brief to notice. */
const DELAY_MS = 400;

/** Makes the dashboard's own server answer /telemetry, so nothing else has to run. */
export function mockApiPlugin(): Plugin {
  return {
    name: "mock-telemetry-api",
    configureServer(server) {
      const handle = createMockApi(sampleData());
      server.config.logger.info("\n  Using the mock API with sample data. The backend is not used.");

      server.middlewares.use(async (request, response, next) => {
        const path = request.url ?? "/";
        if (!/^\/telemetry(?=[/?]|$)/.test(path)) return next();

        request.setEncoding("utf8");
        let requestBody = "";
        for await (const chunk of request) requestBody += chunk;
        await new Promise((resolve) => setTimeout(resolve, DELAY_MS));

        const { status, body } = handle(request.method ?? "GET", path, requestBody);
        response.statusCode = status;
        if (body === undefined) return response.end();
        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify(body));
      });
    },
  };
}
