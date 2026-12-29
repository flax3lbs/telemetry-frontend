# Satellite Telemetry Dashboard

A web page for viewing, filtering, sorting, adding and deleting satellite telemetry. Built with React, TypeScript and Vite. It uses the API in `../telemetry-backend`, or a built-in mock API that needs no backend.

## Run it

Requires Node.js 22.12 or newer (22, 24 or 26).

1. Start the API by following `../telemetry-backend/README.md`. It should be running at http://localhost:8000.
2. In this folder, run:

```sh
npm install
npm start
```

3. Open http://localhost:5173.

The API starts empty and forgets its data when it restarts, so add a few entries first.

If the API runs at a different address, put it in a file named `.env.local` and restart the dashboard:

```sh
API_URL=http://localhost:8080
```

### Run it with the mock API

```sh
npm install
npm run start:mock
```

This needs only this folder. The dashboard's own server answers the API requests, starting with 12 sample entries. Changes last until it stops. The mock covers the endpoints the dashboard uses:

| Method and path | What the mock does |
| --- | --- |
| `GET /telemetry` | Returns the entries, newest first. Accepts `satelliteId` and `status`. |
| `POST /telemetry` | Checks and stores an entry, and returns it with its new ID. |
| `DELETE /telemetry/:id` | Deletes an entry. |

Status codes and error messages have the same format as the real API's. Pagination and `GET /telemetry/:id` are left out because the dashboard doesn't use them.

You can also call it directly:

```sh
curl http://localhost:5173/telemetry
```

### Open it on a phone or another computer

Both start commands also print a `Network` address, such as `http://192.168.1.20:5173`. Open that address on any device on the same network. The API needs no extra setup, because the dashboard's server passes requests on to it.

There is no sign-in, so anyone on the network can view, add and delete entries while the dashboard is running. To keep it to your own computer, add `-- --host localhost` to the start command.

`npm run build` type-checks the code and writes a production build to `dist/`. Wherever that build is hosted, `/telemetry` must be passed on to the API, as `vite.config.ts` does during development.

### Logs

The dashboard logs to the browser's console (**Developer Tools > Console**), with each line marked `[telemetry]`:

| Level | What is logged |
| --- | --- |
| `info` | Each successful API request, such as `GET /telemetry 200 (12 ms)` |
| `warn` | Requests the API refused, with its reason |
| `error` | Requests that failed or never reached the API, and unexpected errors |

Development shows every level. Published builds, including the demo, show only `warn` and `error`. To change that, put `VITE_LOG_LEVEL=info` (or `warn`, `error` or `silent`) in `.env.local`, then restart or rebuild. The entries' contents are never logged.

## Publish the demo

The public demo is a version of the dashboard that needs no server: the mock API runs inside the page. Each visitor gets their own copy of the sample data, and reloading resets it. A line at the top of the page says so.

To publish it on [Vercel](https://vercel.com) from this folder:

```sh
npx vercel login
npx vercel --prod
```

Or import this repository on Vercel and leave **Root Directory** at its default, because the dashboard is at the top of the repository. Vercel then publishes again after every push. `vercel.json` holds the other settings.

To try the demo locally first, run `npm run build:demo` and then `npm run preview`.

## Test it

```sh
npm test
```

The API does not need to be running, because the tests use the mock API. They cover the mock itself, the form rules, filtering, sorting, adding, deleting, and what happens when the API fails.

### Browser tests

A few [Playwright](https://playwright.dev) tests use the dashboard in a real browser, at desktop and phone sizes. They cover filtering, adding, deleting, form errors, dark mode and an unreachable API.

```sh
npm install
npx playwright install chromium   # only once: downloads the test browser
npm run test:e2e
```

They start the dashboard with the mock API on port 5199 by themselves, so nothing else needs to be running. To watch the tests step by step, run `npm run test:e2e -- --ui`.

To see the error handling yourself, stop the API and press **Refresh**.

## Approach

- `src/api.ts` makes every API call and turns failures into readable messages.
- `src/useTelemetry.ts` holds the entries in React state and keeps them in step with the API.
- `src/validation.ts` checks the form before anything is sent, using the same rules as the API.
- `src/view.ts` filters, sorts and formats entries.
- `src/logger.ts` writes to the browser's console.
- `src/components/` holds the form, the filters and the table.
- `mock/` holds the mock API and its sample data. Only the demo build includes it.
- `e2e/` holds the browser tests.
- `src/App.tsx` puts them together.

**State** uses React's own hooks. One page with one list doesn't need Redux.

**Filtering and sorting** happen in the browser on the full list, rather than through the API's `satelliteId` and `status` parameters. That makes filtering instant, lets part of an ID match, and allows sorting, which the API doesn't offer. With many thousands of entries, both should move to the API and use its pagination.

**Dark mode** follows the device's setting until you use the switch in the header. After that, the browser remembers your choice.

**Small screens** show each entry as a card, because six columns don't fit on a phone.

## Assumptions

- **Units** are kilometres and kilometres per second, as in the API.
- **Status values** are `healthy`, `warning` and `critical`, as in the API.
- **Times** are shown and entered in UTC, whatever the user's own time zone.
- **Deleting** asks for confirmation, because it can't be undone.
- **New data from other users** appears after pressing Refresh, or after adding or deleting an entry. The page doesn't update by itself.
