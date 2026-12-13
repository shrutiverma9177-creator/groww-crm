import app from "../server.js";

// Vercel rewrites /prod-api1/* -> /api/prod-api1/*, so strip the /api prefix
// and let Express handle the original /prod-api1/* routes.
export default function handler(req, res) {
  if (typeof req.url === "string" && req.url.startsWith("/api")) {
    req.url = req.url.slice(4) || "/";
  }
  return app(req, res);
}
