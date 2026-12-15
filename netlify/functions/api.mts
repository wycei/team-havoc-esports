import type { Config } from "@netlify/functions";
import { loadViewer } from "../../server/auth.js";
import { HttpError, fail } from "../../server/http.js";
import { match } from "../../server/routes.js";

export default async (req: Request) => {
  const reqUrl = new URL(req.url);
  const route = match(req.method, reqUrl.pathname);
  if (!route) return fail(404, "Not found.");

  try {
    if (req.method !== "GET") {
      // Basic CSRF protection for cookie-authenticated writes.
      const origin = req.headers.get("origin");
      if (origin && origin !== reqUrl.origin) return fail(403, "Cross-site request blocked.");
      const type = req.headers.get("content-type") ?? "";
      if (req.method !== "DELETE" && !type.includes("application/json")) return fail(415, "Send JSON.");
    }
    const viewer = await loadViewer();
    return await route.handler({ req, params: route.params, query: reqUrl.searchParams, viewer });
  } catch (err) {
    if (err instanceof HttpError) return fail(err.status, err.message);
    const code = (err as { code?: string; cause?: { code?: string } }).code ?? (err as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") return fail(409, "That already exists. Names must be unique.");
    if (code === "23503") return fail(409, "That record is still used elsewhere, so it can't be removed.");
    console.error(err);
    return fail(500, "Something went wrong on the server. Please try again.");
  }
};

export const config: Config = {
  path: "/api/*",
};
