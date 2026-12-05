import { allowedAppRequest, discoverSunoOAuth, json } from "../_shared.js";

export async function onRequestPost({ request }) {
  if (!allowedAppRequest(request)) return json({ error: "Origin not allowed." }, 403);

  try {
    const origin = new URL(request.url).origin;
    const redirectUri = new URL("/", origin).toString();
    const oauth = await discoverSunoOAuth();

    let clientId;
    let registrationMode;
    if (oauth.clientIdMetadataDocumentSupported) {
      clientId = new URL("/oauth/client-metadata.json", origin).toString();
      registrationMode = "client-id-metadata";
    } else {
      const registrationBody = {
        client_name: "Suno Slice",
        client_uri: "https://suno-slice.pages.dev/",
        redirect_uris: [redirectUri],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none"
      };
      if (oauth.scopes.length) registrationBody.scope = oauth.scopes.join(" ");
      const registration = await fetch(oauth.registrationEndpoint, {
        method: "POST",
        headers: { "content-type": "application/json", Accept: "application/json" },
        body: JSON.stringify(registrationBody)
      });
      const client = await registration.json().catch(() => ({}));
      if (!registration.ok || typeof client.client_id !== "string") {
        return json({
          error: client.error_description || client.error || "Suno did not register the Suno Slice OAuth client.",
          provider_status: registration.status
        }, 502);
      }
      clientId = client.client_id;
      registrationMode = "dynamic-registration";
    }

    return json({
      client_id: clientId,
      authorization_endpoint: oauth.authorizationEndpoint,
      redirect_uri: redirectUri,
      resource: oauth.resource,
      scope: oauth.scopes.join(" "),
      issuer: oauth.issuer,
      iss_required: oauth.authorizationResponseIssParameterSupported,
      registration_mode: registrationMode
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Could not start Suno authorization." }, 502);
  }
}
