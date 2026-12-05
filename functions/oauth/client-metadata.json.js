export async function onRequestGet({ request }) {
  const origin = new URL(request.url).origin;
  const redirectUri = new URL("/", origin).toString();
  const clientId = new URL("/oauth/client-metadata.json", origin).toString();
  return new Response(JSON.stringify({
    client_id: clientId,
    client_name: "Suno Slice",
    client_uri: "https://suno-slice.pages.dev/",
    redirect_uris: [redirectUri],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none"
  }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": origin,
      "x-content-type-options": "nosniff"
    }
  });
}
