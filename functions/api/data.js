// Cloudflare Pages Function: /api/data
// Lee y guarda toda la base de datos de NEA3DPRINT en Cloudflare KV (NEA3D_KV) o D1 (NEA3D_DB)

async function verifyRequest(request, env) {
  const configuredPassword = env.APP_PASSWORD;
  if (!configuredPassword) return false;
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();
  if (!token) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(configuredPassword),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode("nea3dprint-authorized-session-v1")
  );
  const expected = Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return token === expected;
}

async function ensureD1Table(db) {
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at TEXT NOT NULL)"
    )
    .run();
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const authorized = await verifyRequest(request, env);
  if (!authorized) {
    return new Response(JSON.stringify({ ok: false, error: "No autorizado" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    if (env.NEA3D_KV) {
      const raw = await env.NEA3D_KV.get("nea3dprint_main_state");
      return new Response(
        JSON.stringify({ ok: true, storage: "KV", data: raw ? JSON.parse(raw) : null }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } else if (env.NEA3D_DB) {
      await ensureD1Table(env.NEA3D_DB);
      const row = await env.NEA3D_DB
        .prepare("SELECT payload FROM app_state WHERE id = ?")
        .bind("main")
        .first();
      return new Response(
        JSON.stringify({ ok: true, storage: "D1", data: row ? JSON.parse(row.payload) : null }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } else {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Falta vincular NEA3D_KV (KV) o NEA3D_DB (D1) en Cloudflare Pages -> Settings -> Bindings."
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err.message || "Error leyendo base de datos" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const authorized = await verifyRequest(request, env);
  if (!authorized) {
    return new Response(JSON.stringify({ ok: false, error: "No autorizado" }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const body = await request.json();
    if (!body || typeof body.data !== "object") {
      return new Response(JSON.stringify({ ok: false, error: "Datos inválidos" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const serialized = JSON.stringify(body.data);
    const today = new Date().toISOString().slice(0, 10);

    if (env.NEA3D_KV) {
      await env.NEA3D_KV.put("nea3dprint_main_state", serialized);
      // Respaldo diario automático en la nube (se conserva 30 días)
      await env.NEA3D_KV.put(`backup_${today}`, serialized, { expirationTtl: 60 * 60 * 24 * 30 });
      return new Response(
        JSON.stringify({ ok: true, storage: "KV", savedAt: new Date().toISOString() }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } else if (env.NEA3D_DB) {
      await ensureD1Table(env.NEA3D_DB);
      const now = new Date().toISOString();
      await env.NEA3D_DB
        .prepare(
          "INSERT INTO app_state (id, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at"
        )
        .bind("main", serialized, now)
        .run();
      return new Response(
        JSON.stringify({ ok: true, storage: "D1", savedAt: now }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    } else {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Falta vincular NEA3D_KV o NEA3D_DB en Cloudflare Pages."
        }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err.message || "Error guardando datos" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
