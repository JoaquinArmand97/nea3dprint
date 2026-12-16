// Cloudflare Pages Function: /api/order?t=TOKEN
// Endpoint público de SOLO LECTURA para que el cliente vea únicamente su propio pedido sin clave.

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const token = (url.searchParams.get("t") || "").trim();

  if (!token || token.length < 6) {
    return new Response(
      JSON.stringify({ ok: false, error: "Código de seguimiento inválido." }),
      { status: 400, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
    );
  }

  try {
    let parsedState = null;

    if (env.NEA3D_KV) {
      const raw = await env.NEA3D_KV.get("nea3dprint_main_state");
      if (raw) parsedState = JSON.parse(raw);
    } else if (env.NEA3D_DB) {
      const row = await env.NEA3D_DB
        .prepare("SELECT payload FROM app_state WHERE id = ?")
        .bind("main")
        .first();
      if (row && row.payload) parsedState = JSON.parse(row.payload);
    } else {
      return new Response(
        JSON.stringify({ ok: false, error: "Almacenamiento en la nube no disponible." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const orders = (parsedState && Array.isArray(parsedState.orders)) ? parsedState.orders : [];
    const found = orders.find(
      (o) => o && typeof o.trackToken === "string" && o.trackToken.toLowerCase() === token.toLowerCase()
    );

    if (!found) {
      return new Response(
        JSON.stringify({ ok: false, error: "No encontramos un pedido activo con este enlace." }),
        { status: 404, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
      );
    }

    const safeItems = (Array.isArray(found.items) && found.items.length > 0)
      ? found.items.map(it => ({
          product: String(it.product || "").trim(),
          qty: Math.max(1, Number(it.qty) || 1),
          unitPrice: Math.max(0, Number(it.unitPrice) || 0)
        }))
      : [{
          product: String(found.product || "").trim(),
          qty: Math.max(1, Number(found.qty) || 1),
          unitPrice: Math.max(0, Number(found.unitPrice) || 0)
        }];

    const total = safeItems.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
    const deposit = Math.max(0, Number(found.deposit) || 0);
    const alreadyPaid = found.paymentPreference === "efectivo" || found.paymentPreference === "transferencia";
    const pendingBalance = alreadyPaid ? 0 : Math.max(0, total - deposit);

    // Devuelve SOLO la información segura de ese pedido (sin costos, ni notas internas, ni otros clientes)
    const safeOrder = {
      orderCode: found.orderCode || ("PED-" + token.slice(0, 5).toUpperCase()),
      createdAt: found.createdAt || "",
      clientName: found.clientName || "Cliente",
      product: safeItems.length > 1
        ? safeItems.map(it => `${it.qty}x ${it.product}`).join(" + ")
        : safeItems[0].product,
      qty: safeItems.length > 1 ? 1 : safeItems[0].qty,
      items: safeItems,
      total,
      deposit,
      pendingBalance,
      dueDate: found.dueDate || "",
      status: found.status || "pendiente"
    };

    return new Response(
      JSON.stringify({ ok: true, order: safeOrder }),
      { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: "Error al consultar el estado del pedido." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
