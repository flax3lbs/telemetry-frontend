import { createMockApi } from "./api.ts";
import { sampleData } from "./sample-data.ts";

const DELAY_MS = 400; // long enough to see the loading states

let handle: ReturnType<typeof createMockApi> | undefined;

/**
 * Takes the place of `fetch` in the public demo, which has no server. The mock API runs inside
 * the page, so every visitor has their own entries, and reloading the page starts again.
 */
export async function mockFetch(path: string, init: RequestInit): Promise<Response> {
  await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
  init.signal?.throwIfAborted();

  handle ??= createMockApi(sampleData());
  const { status, body } = handle(init.method ?? "GET", path, init.body?.toString());
  return body === undefined ? new Response(null, { status }) : Response.json(body, { status });
}
