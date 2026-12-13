import app from "../server.js";

// Vercel rewrites /prod-api1/<tail> -> /api/index?__p=<tail>.
// Rebuild the original URL so Express can handle its normal /prod-api1/* routes.
export default function handler(req, res) {
  const url = req.url || "/";
  const qi = url.indexOf("?");
  const qs = qi >= 0 ? url.slice(qi + 1) : "";
  const params = new URLSearchParams(qs);
  const tail = params.get("__p");

  if (tail !== null) {
    const clean = tail.replace(/^\/+/, "");
    req.url = "/prod-api1" + (clean ? "/" + clean : "");
  }

  return app(req, res);
}
