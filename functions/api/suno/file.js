import { allowedAppRequest, json } from "./_shared.js";

// Fetches a Suno download link for the browser when the file host does not allow cross-origin reads.
const SUNO_HOST = /(^|\.)suno\.(ai|com)$/i;

export async function onRequestPost({ request }) {
  if (!allowedAppRequest(request)) return json({ error: "Origin not allowed." }, 403);

  let url;
  try { url = new URL((await request.json()).url); }
  catch { return json({ error: "Expected a download link." }, 400); }
  if (url.protocol !== "https:" || !SUNO_HOST.test(url.hostname)) {
    return json({ error: "Not a Suno download link: " + url.hostname }, 400);
  }

  try {
    const upstream = await fetch(url);
    if (!upstream.ok) return json({ error: "Suno file download returned " + upstream.status }, 502);
    return new Response(upstream.body, {
      headers: {
        "content-type": upstream.headers.get("content-type") || "audio/mpeg",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff"
      }
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not fetch the file." }, 502);
  }
}
