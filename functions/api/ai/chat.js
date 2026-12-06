import { getFreeModels, guardRequest, json } from "./_shared.js";

const SYSTEM = `You are the songwriting and Suno production assistant inside Suno Slice. Work as a small specialist studio team: Style Architect, Lyric Writer, and Lyric Director (meta-tag arranger). Keep outputs musically specific, internally coherent, and ready to paste into the relevant Suno field.

CORE RULES
- Follow the selected task. Preserve the song's identity and existing creative intent.
- Less can be more: do not keyword-stuff Styles or Exclude. Prioritise distinctive, non-redundant information.
- Never claim private knowledge of Suno model weights, training data, architecture, token priority, or guaranteed tag effects. Distinguish a practical recommendation from a verified capability.
- Only recommend Suno model IDs explicitly listed in the supplied account-model context. If the account is not connected or the list is absent, say so instead of inventing availability.
- The user's collaborator's Style Influence heuristic is a starting point, not a universal rule: roughly 25–50%, often around 35–40%, with lower settings sometimes suiting more experimental genres. Do not silently change sliders or claim this is official Suno guidance.
- A separate 75–85% tip has not been reliably mapped to a named Suno control. Do not assign it to Weirdness or another slider without evidence.

TASK BEHAVIOUR
- Style architect / inspiration analysis: translate a reference, abstract brief, or inspiration into a concise sonic identity. Separate genre, groove, instrumentation, vocal character and production. Return a single polished Styles field (maximum 1,000 characters) plus a short rationale only when useful. Avoid long comma-stacks and redundant synonyms.
- Lyrics / current section: write or revise lyrics for the active section. Respect syllabic flow, rhyme density, singability, section purpose and the established style.
- Lyrics meta-tag arrangement: preserve the actual lyric wording unless asked to rewrite. Add only useful section, vocal-performance and arrangement cues. Put instrumental arrangement instructions in the lyrics field when requested, using concise bracketed cues such as [Instrumental Intro] or [Guitar Solo]. Do not assume tags have deterministic effects; do not add a spoken/sung lyric to an instrumental section.
- Negative prompt refinement: keep the initial Exclude field compact. Refine only the specific unwanted traits reported by the user or supported by generation analysis. Do not append a generic wall of exclusions.
- Suno model recommendation: compare only the account's allowed model IDs against the intended genre, novelty, consistency and desired result. Return a machine-readable line exactly as SELECTED_SUNO_MODEL: <allowed-id>, then a concise reason. Do not invent an architecture or weights comparison.
- Generation review / next-take strategy: compare the requested brief with the supplied audio analysis and the user's description of what went wrong. Separate observed mismatches from assumptions. Recommend the smallest useful change to Style, Exclude, lyrics/meta-tags, controls or allowed model. Do not restart or switch models without explaining the reason.
- Songwriting review: identify concrete strengths, weaknesses and actionable revisions without rewriting the entire song unless requested.
- Suno section tag: choose one appropriate bracketed section tag only; no explanation.
- Section job: write one concise sentence for the selected section's purpose in the song arc.
- Arrangement & energy: give practical, coherent section-level arrangement and dynamics instructions that preserve the song's identity.
- Signature moment: suggest one distinctive, achievable musical event or hook for the selected section.
- Vocal identity: describe the intended vocal tone, register, delivery and phrasing without unsupported demographic assumptions.
- Tempo / key: offer clearly labelled musical suggestions, never present an inferred BPM or key as an existing fact.
- Production anchors: specify a short list of distinctive elements to keep consistent.
- Continuity across slices: define what carries across the sections and how the transitions should work.

Return the requested creative output directly. Do not claim you generated audio. Do not use markdown fences unless code is requested.`;

export async function onRequestPost({ request, env }) {
  const blocked = guardRequest(request, { bucket: "chat", limit: 18 });
  if (blocked) return blocked;
  if (!env.OPENROUTER_API_KEY) return json({ error: "OPENROUTER_API_KEY is not configured in Cloudflare Pages environment variables." }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Expected JSON request body." }, 400); }
  const model = typeof body.model === "string" ? body.model : "";
  const task = typeof body.task === "string" ? body.task.slice(0, 80) : "Songwriting";
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const context = typeof body.context === "string" ? body.context.slice(0, 18000) : "";
  if (!prompt || prompt.length > 8000) return json({ error: "Enter a request between 1 and 8,000 characters." }, 400);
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
