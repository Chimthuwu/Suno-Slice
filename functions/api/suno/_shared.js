const SUNO_MCP_URL = "https://api.suno.com/mcp";
const SUNO_AUTH_SERVER = "https://studio-api-prod.suno.com/api/v2/external/oauth";

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

export function allowedAppRequest(request) {
  const origin = request.headers.get("Origin");
  const requestOrigin = new URL(request.url).origin;
  if (!origin || origin !== requestOrigin) return false;
  return requestOrigin === "https://suno-slice.pages.dev" ||
    /^https:\/\/[a-z0-9-]+\.suno-slice\.pages\.dev$/.test(requestOrigin) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestOrigin);
}

function sameAuthOrigin(endpoint, authOrigin) {
  try { return new URL(endpoint).origin === authOrigin; }
  catch { return false; }
}

export async function discoverSunoOAuth() {
  let resource = null;
  let resourceError = null;
  for (const url of [
    "https://api.suno.com/.well-known/oauth-protected-resource/mcp",
    "https://api.suno.com/.well-known/oauth-protected-resource"
  ]) {
    try {
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Protected-resource discovery returned " + response.status);
      resource = await response.json();
      if (Array.isArray(resource.authorization_servers) && resource.authorization_servers.length) break;
    } catch (error) {
      resourceError = error;
    }
  }
  if (!resource?.authorization_servers?.length) {
    throw new Error(resourceError?.message || "Suno OAuth resource metadata did not identify an authorization server.");
  }

  const authServer = resource.authorization_servers[0];
  const authUrl = new URL(authServer);
  const expectedAuthUrl = new URL(SUNO_AUTH_SERVER);
  if (authUrl.origin !== expectedAuthUrl.origin ||
      authUrl.pathname.replace(/\\/+$/, "") !== expectedAuthUrl.pathname.replace(/\\/+$/, "")) {
    throw new Error("Suno returned an unexpected authorization server.");
  }
  const metadataUrl = authUrl.origin + "/.well-known/oauth-authorization-server" + authUrl.pathname;
  const metadataResponse = await fetch(metadataUrl, { headers: { Accept: "application/json" } });
  if (!metadataResponse.ok) throw new Error("Suno OAuth server metadata returned " + metadataResponse.status);
  const metadata = await metadataResponse.json();
  if (metadata.issuer !== authServer) {
    throw new Error("Suno OAuth issuer does not match the discovered authorization server.");
  }

  for (const key of ["authorization_endpoint", "token_endpoint"]) {
    if (!metadata[key] || !sameAuthOrigin(metadata[key], authUrl.origin)) {
      throw new Error("Suno OAuth metadata is missing a safe " + key + ".");
    }
  }
  if (!metadata.registration_endpoint && metadata.client_id_metadata_document_supported !== true) {
    throw new Error("Suno does not advertise a supported public-client registration method.");
  }
  if (!Array.isArray(metadata.code_challenge_methods_supported) ||
      !metadata.code_challenge_methods_supported.includes("S256")) {
    throw new Error("Suno OAuth does not advertise PKCE S256 support.");
  }

  return {
    resource: resource.resource || SUNO_MCP_URL,
    scopes: Array.isArray(resource.scopes_supported) ? resource.scopes_supported : [],
    authorizationEndpoint: metadata.authorization_endpoint,
    tokenEndpoint: metadata.token_endpoint,
    registrationEndpoint: metadata.registration_endpoint || null,
    issuer: metadata.issuer,
    clientIdMetadataDocumentSupported: metadata.client_id_metadata_document_supported === true,
    authorizationResponseIssParameterSupported: metadata.authorization_response_iss_parameter_supported === true
  };
}

export { SUNO_MCP_URL };
