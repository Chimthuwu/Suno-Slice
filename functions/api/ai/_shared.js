const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const FREE_SUFFIX = ":free";
const MODEL_CACHE_MS = 5 * 60 * 1000;
let cachedModels = null;
let cachedAt = 0;
const requestWindows = new Map();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

function allowedOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return request.method === "GET";
  return origin === "https://suno-slice.pages.dev" ||
    /^https:\/\/[a-z0-9-]+\.suno-slice\.pages\.dev$/.test(origin) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

function rateAllowed(request) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const entry = requestWindows.get(ip);
  if (!entry || now - entry.start > 60_000) {
    requestWindows.set(ip, { start: now, count: 1 });
    if (requestWindows.size > 2000) {
      for (const [key, value] of requestWindows) if (now - value.start > 60_000) requestWindows.delete(key);
    }
    return true;
  }
  if (entry.count >= 8) return false;
  entry.count++;
  return true;
}

export async function getFreeModels(env) {
  if (!env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY is not configured");
  if (cachedModels && Date.now() - cachedAt < MODEL_CACHE_MS) return cachedModels;
  const response = await fetch(OPENROUTER_BASE + "/models", {
    headers: { Authorization: "Bearer " + env.OPENROUTER_API_KEY }
  });
  if (!response.ok) throw new Error("OpenRouter model catalogue returned " + response.status);
  const payload = await response.json();
  cachedModels = (payload.data || [])
    .filter(model => typeof model.id === "string" && model.id.endsWith(FREE_SUFFIX) &&
      Number(model.pricing?.prompt) === 0 && Number(model.pricing?.completion) === 0)
    .map(model => ({ id: model.id, name: model.name || model.id, context_length: model.context_length || null }))
    .sort((a, b) => a.name.localeCompare(b.name));
  cachedAt = Date.now();
  return cachedModels;
}

export function guardRequest(request) {
  if (!allowedOrigin(request)) return json({ error: "Origin not allowed" }, 403);
  if (!rateAllowed(request)) return json({ error: "Rate limit reached. Wait one minute and try again." }, 429);
  return null;
}

export { json };
