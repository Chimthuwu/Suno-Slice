import { allowedAppRequest, json, SUNO_MCP_URL } from "./_shared.js";

const ALLOWED_METHODS = new Set([
  "initialize",
  "notifications/initialized",
  "tools/list",
  "tools/call",
  "ping"
]);
const ALLOWED_TOOLS = new Set([
  "account-usage", "account_usage",
  "account-me", "account_me",
  "audio-create", "audio_create",
  "audio-retrieve", "audio_retrieve",
  "audio-analysis", "audio_analysis",
  "audio-download", "audio_download"
]);
const MCP_PROTOCOL_VERSION = "2025-03-26";

function parseSse(text) {
  const messages = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const data = block.split(/\r?\n/)
      .filter(line => line.startsWith("data:"))
      .map(line => line.slice(5).trim())
      .join("\n");
    if (!data || data === "[DONE]") continue;
    try { messages.push(JSON.parse(data)); } catch {}
  }
  return messages.length ? messages[messages.length - 1] : null;
}

export async function onRequestPost({ request }) {
  if (!allowedAppRequest(request)) return json({ error: "Origin not allowed." }, 403);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Expected a JSON request body." }, 400); }

  const accessToken = body.access_token;
  const message = body.message;
  const sessionId = typeof body.session_id === "string" ? body.session_id : "";
  if (typeof accessToken !== "string" || accessToken.length < 20 || accessToken.length > 8192) {
    return json({ error: "Suno authorization is missing or invalid. Reconnect your account." }, 401);
  }
  if (!message || message.jsonrpc !== "2.0" || !ALLOWED_METHODS.has(message.method)) {
    return json({ error: "Unsupported MCP request." }, 400);
  }
  if (message.method === "tools/call" &&
      !ALLOWED_TOOLS.has(message.params?.name)) {
    return json({ error: "This Suno tool is not enabled in Suno Slice." }, 403);
  }

  const headers = {
    Authorization: "Bearer " + accessToken,
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "MCP-Protocol-Version": MCP_PROTOCOL_VERSION
  };
  if (sessionId) headers["MCP-Session-Id"] = sessionId;

  try {
    const upstream = await fetch(SUNO_MCP_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(message)
    });
    const returnedSessionId = upstream.headers.get("Mcp-Session-Id") || sessionId || null;
    const contentType = upstream.headers.get("content-type") || "";
    const raw = await upstream.text();
    let responseMessage = null;
    if (raw) {
      if (contentType.includes("text/event-stream")) responseMessage = parseSse(raw);
      else {
        try { responseMessage = JSON.parse(raw); }
        catch { responseMessage = null; }
      }
    }
    if (!upstream.ok) {
      const upstreamError = responseMessage?.error?.message || responseMessage?.message || raw.slice(0, 500);
      return json({
        error: upstreamError || "Suno MCP returned HTTP " + upstream.status,
        provider_status: upstream.status,
        session_id: returnedSessionId,
        message: responseMessage
      }, upstream.status === 401 || upstream.status === 403 ? upstream.status : 502);
    }
    return json({ session_id: returnedSessionId, message: responseMessage, accepted: upstream.status === 202 });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not reach Suno MCP." }, 502);
  }
}
