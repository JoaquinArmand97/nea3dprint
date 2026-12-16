// =========================================================================
// SEGUIMIENTO PÚBLICO DE PEDIDOS PARA CLIENTES (/api/order?t=TOKEN)
// =========================================================================
function generateTrackToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz";
  let out = "";
  if (window.crypto && window.crypto.getRandomValues) {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      out += chars[bytes[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 12; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return out;
}

function ensureOrderTrackInfo(o) {
  if (!o) return false;
  let changed = false;
  if (!o.trackToken || typeof o.trackToken !== "string" || o.trackToken.length < 6) {
    o.trackToken = generateTrackToken();
    changed = true;
  }
  if (!o.orderCode) {
    o.orderCode = "PED-" + o.trackToken.slice(0, 5).toUpperCase();
    changed = true;
  }
  return changed;
}

function buildPublicTrackUrl(token) {
  const base = (window.location.origin && window.location.origin !== "null")
    ? (window.location.origin + window.location.pathname)
    : "https://nea3dprint.pages.dev/";
  return `${base}?t=${encodeURIComponent(token)}`;
}

window.copyOrderTrackLink = async function(orderId) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o) return;
  const createdNew = ensureOrderTrackInfo(o);
  const url = buildPublicTrackUrl(o.trackToken);
  if (createdNew) {
    await saveState(true);
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(`Link de seguimiento (${o.orderCode}) copiado ✓`);
  } catch {
    window.prompt("Copiá el enlace de seguimiento para enviar al cliente:", url);
  }
};

function openPublicTrackView(token) {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appRoot").classList.add("hidden");
  const screen = document.getElementById("publicTrackScreen");
  screen.classList.remove("hidden");
  document.title = "NEA3DPRINT · Seguimiento de pedido";
  loadPublicOrderTrack(token, false);
}

window.loadPublicOrderTrack = async function(token, isManualRefresh = false) {
  const bodyEl = document.getElementById("publicTrackBody");
  const badgeEl = document.getElementById("trackCodeBadge");
  const refreshBtn = document.getElementById("btnRefreshTrack");
  if (isManualRefresh && refreshBtn) {
    animateEl(refreshBtn, "rotateIn", "animate__faster");
  }

  if (!isManualRefresh) {
    bodyEl.innerHTML = `<p style="text-align: center; color: var(--text-muted); padding: 20px 0;">Consultando estado de tu pedido...</p>`;
  }

  try {
    const res = await fetch(`/api/order?t=${encodeURIComponent(token)}`, { cache: "no-store" });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("El seguimiento en vivo requiere conexión al servidor de Cloudflare.");
    }
    const json = await res.json();
    if (!json.ok || !json.order) {
      badgeEl.textContent = "ENLACE NO ENCONTRADO";
      badgeEl.className = "badge badge-red";
      bodyEl.innerHTML = `
        <div class="animate__animated animate__shakeX animate__faster" style="text-align:center; padding: 14px 4px;">
          <p style="color: var(--red); font-weight: 600; margin-bottom: 8px;">
            ${escapeHtml(json.error || "No encontramos un pedido activo con este enlace.")}
          </p>
          <p style="font-size: 0.82rem; color: var(--text-muted);">
            Si creés que es un error, escribinos por WhatsApp y te reenviamos tu código.
          </p>
        </div>
      `;
      return;
    }

    const ord = json.order;
    const steps = [
      { key: "pendiente", label: "Pendiente", icon: "🕒", pct: 25, desc: "Recibimos tu pedido y está en cola para iniciar producción." },
      { key: "proceso",   label: "En proceso", icon: "🖨️", pct: 50, desc: "Estamos imprimiendo y preparando tu pieza 3D en el taller." },
      { key: "terminado", label: "Terminado", icon: "✅", pct: 75, desc: "¡Tu pedido ya está terminado y listo para coordinar la entrega!" },
      { key: "entregado", label: "Entregado", icon: "🎉", pct: 100, desc: "¡Pedido entregado! Muchas gracias por confiar en NEA3DPRINT." }
    ];
    const currentIdx = Math.max(0, steps.findIndex(s => s.key === ord.status));
    const currentStep = steps[currentIdx];

    badgeEl.textContent = `PEDIDO ${ord.orderCode || ""}`;
    badgeEl.className = ord.status === "entregado" || ord.status === "terminado"
      ? "badge badge-green"
      : "badge badge-blue";
    animateEl(badgeEl, ord.status === "terminado" || ord.status === "entregado" ? "tada" : "pulse", "animate__faster");

    bodyEl.innerHTML = `
      <div class="animate__animated animate__fadeIn animate__faster">
        <div style="margin-bottom: 10px;">
          <div style="font-size: 0.8rem; color: var(--text-muted);">Cliente</div>
          <div style="font-family:'Space Grotesk',sans-serif; font-size: 1.15rem; font-weight: 700;">
            ${escapeHtml(ord.clientName)}
          </div>
          <div style="font-size: 0.96rem; color: var(--brand-light); font-weight: 600; margin-top: 2px;">
            ${Array.isArray(ord.items) && ord.items.length > 1
              ? ord.items.map(it => `${it.qty}x ${escapeHtml(it.product)}`).join(" + ")
              : `${ord.qty}x ${escapeHtml(ord.product)}`}
          </div>
        </div>

        <div class="layer-progress" title="Avance: ${currentStep.pct}%">
          <div class="layer-fill ${ord.status === 'entregado' ? 'done' : ''}" style="width: ${currentStep.pct}%;"></div>
        </div>

        <div class="track-timeline">
          ${steps.map((st, idx) => {
            const isDone = idx < currentIdx;
            const isCurr = idx === currentIdx;
            const cls = isCurr
              ? `track-step current ${st.key === 'entregado' ? 'entregado' : ''}`
              : (isDone ? "track-step done" : "track-step");
            return `
              <div class="${cls} animate__animated animate__fadeInUp animate__faster" style="animation-delay:${idx * 45}ms;">
                <div style="font-size:1.05rem; margin-bottom:2px;">${isDone ? "✓" : st.icon}</div>
                <div>${st.label}</div>
              </div>
            `;
          }).join("")}
        </div>

        <div style="background: var(--bg-input); border: 1px solid var(--border); border-radius: 10px; padding: 11px 13px; font-size: 0.85rem; color: var(--text-main); margin-bottom: 12px;">
          <b>${currentStep.icon} ${currentStep.label}:</b> ${currentStep.desc}
        </div>

        <div class="track-info-grid">
          <div class="track-info-box">
            <div class="track-info-label">Total</div>
            <div class="track-info-val">${fmtMoney(ord.total)}</div>
          </div>
          <div class="track-info-box">
            <div class="track-info-label">Seña / Pagado</div>
            <div class="track-info-val" style="color: var(--green);">${fmtMoney(ord.deposit)}</div>
          </div>
          <div class="track-info-box">
            <div class="track-info-label">Saldo restante</div>
            <div class="track-info-val" style="color: ${ord.pendingBalance > 0 ? 'var(--yellow)' : 'var(--green)'};">
              ${ord.pendingBalance > 0 ? fmtMoney(ord.pendingBalance) : "Pagado ✓"}
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-top: 14px;">
          <span style="font-size: 0.78rem; color: var(--text-muted);">
            ${ord.dueDate ? `Entrega estimada: <b>${escapeHtml(ord.dueDate)}</b>` : "Fecha de entrega a coordinar"}
          </span>
          <button type="button" id="btnRefreshTrack" class="btn btn-secondary btn-sm" onclick="loadPublicOrderTrack('${escapeHtml(token)}', true)">
            ↻ Actualizar estado
          </button>
        </div>
      </div>
    `;
  } catch (err) {
    badgeEl.textContent = "SIN CONEXIÓN";
    badgeEl.className = "badge badge-yellow";
    bodyEl.innerHTML = `
      <div class="animate__animated animate__shakeX animate__faster" style="text-align:center; padding: 14px 4px;">
        <p style="color: var(--yellow); font-weight: 600; margin-bottom: 8px;">
          No se pudo consultar el estado en este momento.
        </p>
        <button type="button" class="btn btn-primary btn-sm" onclick="loadPublicOrderTrack('${escapeHtml(token)}', true)">
          Reintentar
        </button>
      </div>
    `;
  }
};

// Arrancar verificación (modo seguimiento público por token o panel admin normal)
const _initialParams = new URLSearchParams(window.location.search);
const _publicTrackToken = (_initialParams.get("t") || _initialParams.get("pedido") || _initialParams.get("track") || "").trim();
if (_publicTrackToken) {
  openPublicTrackView(_publicTrackToken);
} else {
  initAuth();
}
