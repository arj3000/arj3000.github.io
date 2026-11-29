// Tiny UK feed relay: fetches flight data server-side, caches it briefly, adds CORS.
const http = require("http");
const OK = ["api.adsb.lol", "opendata.adsb.fi", "api.airplanes.live", "opensky-network.org", "overpass-api.de"];
const cache = new Map(); // url -> {t, status, body, type}
const TTL = 6000;
http.createServer(async (req, res) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  const q = new URL(req.url, "http://x").searchParams.get("u") || "";
  if (!q) { res.writeHead(200, { ...cors, "Content-Type": "text/plain" }); return res.end("Tiny UK relay OK"); }
  let host = ""; try { host = new URL(q).host } catch {}
  if (!OK.includes(host)) { res.writeHead(403, cors); return res.end("no"); }
  try {
    if (req.method === "POST") {
      let body = ""; for await (const c of req) body += c;
      const r = await fetch(q, { method: "POST", body, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
      res.writeHead(r.status, { ...cors, "Content-Type": r.headers.get("content-type") || "application/json" });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const hit = cache.get(q);
    if (hit && Date.now() - hit.t < TTL) { res.writeHead(hit.status, { ...cors, "Content-Type": hit.type }); return res.end(hit.body); }
    const r = await fetch(q, { headers: { "User-Agent": "TinyUK hobby map (github.com/arj3000)" } });
    const body = Buffer.from(await r.arrayBuffer()), type = r.headers.get("content-type") || "application/json";
    if (r.ok) cache.set(q, { t: Date.now(), status: r.status, body, type });
    else if (hit) { res.writeHead(hit.status, { ...cors, "Content-Type": hit.type }); return res.end(hit.body); }
    res.writeHead(r.status, { ...cors, "Content-Type": type }); res.end(body);
  } catch (e) { res.writeHead(502, cors); res.end("relay error"); }
}).listen(process.env.PORT || 3000);
