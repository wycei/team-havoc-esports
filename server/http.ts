export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export const fail = (status: number, message: string) => json({ error: message }, status);

type Body = Record<string, unknown>;

export async function readBody(req: Request): Promise<Body> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Body;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "Request body must be a JSON object.");
}

export function str(v: unknown, field: string, opts: { max?: number; required?: boolean } = {}): string {
  const max = opts.max ?? 500;
  if (v === undefined || v === null) {
    if (opts.required) throw new HttpError(400, `${field} is required.`);
    return "";
  }
  if (typeof v !== "string") throw new HttpError(400, `${field} must be text.`);
  const s = v.trim();
  if (opts.required && !s) throw new HttpError(400, `${field} is required.`);
  if (s.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return s;
}

export function int(v: unknown, field: string, min = 0, max = 1000): number {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${field} must be a whole number between ${min} and ${max}.`);
  }
  return n;
}

export function optInt(v: unknown, field: string, min = 0, max = 1000): number | null {
  if (v === undefined || v === null || v === "") return null;
  return int(v, field, min, max);
}

export function optNum(v: unknown, field: string, min = 0, max = 100): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) {
    throw new HttpError(400, `${field} must be a number between ${min} and ${max}.`);
  }
  return Math.round(n * 100) / 100;
}

export function oneOf<T extends string>(v: unknown, field: string, values: readonly T[]): T {
  if (typeof v !== "string" || !values.includes(v as T)) {
    throw new HttpError(400, `${field} must be one of: ${values.join(", ")}.`);
  }
  return v as T;
}

export function url(v: unknown, field: string): string {
  const s = str(v, field, { max: 2000 });
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    throw new HttpError(400, `${field} must be a full http(s) link.`);
  }
}

export const TIERS = ["S", "A", "B", "C", "D", "E", "F"] as const;
export type Tier = (typeof TIERS)[number];
