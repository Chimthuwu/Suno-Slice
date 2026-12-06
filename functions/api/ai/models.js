import { getFreeModels, guardRequest, json } from "./_shared.js";

export async function onRequestGet({ request, env }) {
  const blocked = guardRequest(request, { bucket: "models", limit: 30 });
  if (blocked) return blocked;
  try {
    const models = await getFreeModels(env);
    return json({ models });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OpenRouter is unavailable";
    return json({ error: message }, message.includes("not configured") ? 503 : 502);
  }
}
