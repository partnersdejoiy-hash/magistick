/**
 * Absolute URL on this site's public address. Behind Hostinger's proxy req.url is the internal
 * http://0.0.0.0:3000, so redirects must be built from the forwarded host instead.
 */
export function here(req: Request, path: string): URL {
  const h = req.headers;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? new URL(req.url).host).split(",")[0].trim();
  const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/.test(host);
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim();
  return new URL(path, `${proto}://${host}`);
}
