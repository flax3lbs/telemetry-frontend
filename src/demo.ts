/** True only in the public demo (`npm run build:demo`). Other builds leave the demo code out. */
export const IS_DEMO = import.meta.env.MODE === "demo";
