import { getFreeModels, guardRequest, json } from "./_shared.js";

const SYSTEM = `You are the songwriting and Suno prompt-writing assistant inside Suno Slice.
Write specific, musically coherent material. Respect the requested task and the current song's existing direction.
Do not claim you generated audio. Do not invent Suno controls or guarantee that prompt tags have fixed model weights.
Return the requested creative output directly, without a preamble or markdown fences unless formatting is useful.`;

export async function onRequestPost({ request, env }) {
  const blocked = guardRequest(request);
  if (blocked) return blocked;
  if (!env.OPENROUTER_API_KEY) return json({ error: "OPENROUTER_API_KEY is not configured in Cloudflare Pages environment variables." }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Expected JSON request body." }, 400); }
  const model = typeof body.model === "string" ? body.model : "";
  const task = typeof body.task === "string" ? body.task.slice(0, 80) : "Songwriting";
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const context = typeof body.context === "string" ? body.context.slice(0, 18000) : "";
  if (!prompt || prompt.length > 5000) return json({ error: "Enter a request between 1 and 5,000 characters." }, 400);
  if (Number(request.headers.get("Content-Length") || 0) > 65_536) return json({ error: "Request is too large." }, 413);

  // Hard gate: only catalogue-verified, zero-priced OpenRouter :free variants are accepted.
  if (!model.endsWith(":free")) return json({ error: "Blocked: Suno Slice only permits explicitly free OpenRouter model IDs ending in :free." }, 403);
  try {
    const models = await getFreeModels(env);
    if (!models.some(item => item.id === model)) return json({ error: "That model is not currently verified as a zero-cost :free model. Refresh the model list." }, 403);
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.OPENROUTER_API_KEY,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://suno-slice.pages.dev",
        "X-Title": "Suno Slice"
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: "TASK: " + task + "\n\nCURRENT SONG CONTEXT:\n" + (context || "(none supplied)") + "\n\nREQUEST:\n" + prompt }
        ],
        temperature: 0.78,
        max_tokens: 1800,
        provider: { allow_fallbacks: false }
      })
    });
    const result = await response.json();
    if (!response.ok) return json({ error: result.error?.message || "OpenRouter request failed (" + response.status + ").", provider_status: response.status }, response.status === 429 ? 429 : 502);
    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) return json({ error: "The selected free model returned no text." }, 502);
    return json({ text: content.trim(), model });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "OpenRouter request failed." }, 502);
  }
}
