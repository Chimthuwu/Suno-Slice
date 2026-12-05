import http from "node:http";

const UPSTREAM = process.env.SUNO_BRIDGE_ORIGIN || "http://127.0.0.1:8787";
const HOST = "127.0.0.1";
const PORT = Number(process.env.SUNO_SLICE_PROXY_PORT || 8788);
const ALLOWED_ORIGINS = new Set([
  "https://suno-slice.pages.dev",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
]);
const isAllowedOrigin = origin => ALLOWED_ORIGINS.has(origin) ||
  /^https:\/\/[a-z0-9-]+\.suno-slice\.pages\.dev$/.test(origin);
const ALLOWED_PATH = /^\/(health|api\/(tools|usage|models|songs(?:\/wait)?|library(?:\/liked)?|songs\/[A-Za-z0-9_-]+))$/;

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  if (origin && !isAllowedOrigin(origin)) {
    res.writeHead(403, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Origin not allowed" }));
    return;
  }
  const cors = origin ? {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type",
    "access-control-max-age": "600",
    "vary": "Origin"
  } : {};
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    res.end();
    return;
  }
  if (!["GET", "POST"].includes(req.method || "")) {
    res.writeHead(405, { ...cors, "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }
  const url = new URL(req.url || "/", UPSTREAM);
  if (!ALLOWED_PATH.test(url.pathname)) {
    res.writeHead(404, { ...cors, "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Endpoint not exposed by the local connector proxy" }));
    return;
  }
  if (url.pathname.startsWith("/api/") && !req.headers.authorization?.startsWith("Bearer ")) {
    res.writeHead(401, { ...cors, "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Enter the local bridge API key in Suno Slice" }));
    return;
  }
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024) throw new Error("Request body exceeds 1 MB");
      chunks.push(chunk);
    }
    const headers = {};
    if (req.headers.authorization) headers.Authorization = req.headers.authorization;
    if (req.headers["content-type"]) headers["Content-Type"] = req.headers["content-type"];
    const upstream = await fetch(url, {
      method: req.method,
      headers,
      body: req.method === "POST" ? Buffer.concat(chunks) : undefined
    });
    const body = Buffer.from(await upstream.arrayBuffer());
    res.writeHead(upstream.status, {
      ...cors,
      "content-type": upstream.headers.get("content-type") || "application/json",
      "cache-control": "no-store",
      "content-length": body.length
    });
    res.end(body);
  } catch (error) {
    res.writeHead(502, { ...cors, "content-type": "application/json" });
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : "Local Suno bridge unavailable" }));
  }
});

server.listen(PORT, HOST, () => {
  console.log("Suno Slice local CORS proxy: http://" + HOST + ":" + PORT);
  console.log("Forwarding to official-MCP REST bridge at " + UPSTREAM);
});
