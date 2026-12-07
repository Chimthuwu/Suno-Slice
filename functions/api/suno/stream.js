import { allowedAppRequest, json } from "./_shared.js";

const CLIP_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function onRequestPost({ request }) {
  if (!allowedAppRequest(request)) return json({ error: "Origin not allowed." }, 403);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Expected a JSON request body." }, 400); }

  const { access_token: token, id } = body;
  if (typeof token !== "string" || token.length < 20 || token.length > 8192) {
    return json({ error: "Suno authorization is missing or invalid. Reconnect your account." }, 401);
  }
  if (typeof id !== "string" || !CLIP_ID.test(id)) return json({ error: "Invalid clip ID." }, 400);

  try {
    let upstream = await fetch("https://api.suno.com/v0/audio/" + id + "/stream", {
      headers: { Authorization: "Bearer " + token },
      redirect: "manual"
    });
    const location = upstream.headers.get("Location");
    // The token stays with api.suno.com: a redirect to file storage is followed without it.
    if (upstream.status >= 300 && upstream.status < 400 && location) {
      upstream = await fetch(new URL(location, "https://api.suno.com"));
    }
    if (!upstream.ok) {
      const detail = (await upstream.text()).slice(0, 300);
      return json({ error: "Suno stream returned " + upstream.status + ": " + detail }, upstream.status === 401 ? 401 : 502);
    }
    return new Response(upstream.body, {
      headers: {
        "content-type": upstream.headers.get("content-type") || "audio/mpeg",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      }
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not reach Suno." }, 502);
  }
}
