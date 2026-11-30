// Cloudflare Pages Function: /api/auth
// Verifica la contraseña única configurada en la variable de entorno APP_PASSWORD

async function signToken(password) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode("nea3dprint-authorized-session-v1")
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const configuredPassword = env.APP_PASSWORD;

  if (!configuredPassword) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Falta configurar la variable APP_PASSWORD en Cloudflare Pages (Settings -> Variables and Secrets)."
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Solicitud inválida" }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  if (!body.password || body.password !== configuredPassword) {
    return new Response(
      JSON.stringify({ ok: false, error: "Contraseña incorrecta" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const token = await signToken(configuredPassword);
  return new Response(
    JSON.stringify({
      ok: true,
      token,
      storageType: env.NEA3D_KV ? "KV" : env.NEA3D_DB ? "D1" : "NONE"
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const configuredPassword = env.APP_PASSWORD;
  if (!configuredPassword) {
    return new Response(
      JSON.stringify({ ok: false, configured: false }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();
  const expected = await signToken(configuredPassword);

  if (token && token === expected) {
    return new Response(
      JSON.stringify({
        ok: true,
        configured: true,
        storageType: env.NEA3D_KV ? "KV" : env.NEA3D_DB ? "D1" : "NONE"
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }
  return new Response(
    JSON.stringify({ ok: false, configured: true }),
    { status: 401, headers: { "Content-Type": "application/json" } }
  );
}
