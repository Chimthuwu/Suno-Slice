import { allowedAppRequest, discoverSunoOAuth, json } from "../_shared.js";

function validText(value, max = 8192) {
  return typeof value === "string" && value.length > 0 && value.length <= max;
}

export async function onRequestPost({ request }) {
  if (!allowedAppRequest(request)) return json({ error: "Origin not allowed." }, 403);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "Expected a JSON request body." }, 400); }

  const grantType = body.grant_type;
  const clientId = body.client_id;
  if (!validText(clientId, 512)) return json({ error: "Missing OAuth client ID." }, 400);
  if (!["authorization_code", "refresh_token"].includes(grantType)) {
    return json({ error: "Unsupported OAuth grant type." }, 400);
  }

  const redirectUri = new URL("/", new URL(request.url).origin).toString();
  const form = new URLSearchParams({
    grant_type: grantType,
    client_id: clientId
  });

  if (grantType === "authorization_code") {
    if (!validText(body.code, 4096) || !validText(body.code_verifier, 256)) {
      return json({ error: "Missing authorization code or PKCE verifier." }, 400);
    }
    if (body.redirect_uri !== redirectUri) return json({ error: "OAuth redirect URI mismatch." }, 400);
    form.set("code", body.code);
    form.set("code_verifier", body.code_verifier);
    form.set("redirect_uri", redirectUri);
  } else {
    if (!validText(body.refresh_token, 8192)) return json({ error: "Missing refresh token." }, 400);
    form.set("refresh_token", body.refresh_token);
  }

  try {
    const oauth = await discoverSunoOAuth();
    form.set("resource", oauth.resource);
    const response = await fetch(oauth.tokenEndpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: form.toString()
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.access_token) {
      return json({
        error: result.error_description || result.error || "Suno token exchange failed.",
        provider_status: response.status
      }, response.status === 400 || response.status === 401 ? response.status : 502);
    }
    return json(result);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Suno token exchange failed." }, 502);
  }
}
