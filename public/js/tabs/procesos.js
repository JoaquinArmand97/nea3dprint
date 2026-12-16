// =========================================================================
// 8. PESTAÑA PROCESOS (VISTA POR CLIENTE SIN ALTERAR LA BASE DE DATOS)
// =========================================================================
function renderProcesos(container) {
  const today = todayISO();
  const statusMeta = {
    pendiente: { label: "Pendiente", pct: 25, badge: "badge-yellow", priority: 2 },
    proceso:   { label: "En proceso", pct: 50, badge: "badge-blue", priority: 1 },
    terminado: { label: "Terminado", pct: 75, badge: "badge-green", priority: 0 },
    entregado: { label: "Entregado", pct: 100, badge: "badge-green", priority: 3 }
  };

  // Agrupar pedidos existentes por cliente (solo lectura derivada de state.orders)
  const groupsMap = new Map();
  state.orders.forEach(o => {
    const displayName = (o.clientName || "").trim() || "Cliente sin nombre";
    const key = displayName.toLowerCase();
    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        key,
        name: displayName,
        phone: o.clientPhone || findClientPhone(displayName) || "",
        orders: []
      });
    }
    const g = groupsMap.get(key);
    if (!g.phone && o.clientPhone) g.phone = o.clientPhone;
    g.orders.push(o);
  });

  const allGroups = Array.from(groupsMap.values()).map(g => {
    const sortedOrders = [...g.orders].sort((a, b) => {
      const pa = (statusMeta[a.status] || statusMeta.pendiente).priority;
      const pb = (statusMeta[b.status] || statusMeta.pendiente).priority;
      if (pa !== pb) return pa - pb;
      return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
    });

    let cPend = 0, cProc = 0, cTerm = 0, cEnt = 0;
    let pctSum = 0;
    let activeBalance = 0;
    sortedOrders.forEach(o => {
      const meta = statusMeta[o.status] || statusMeta.pendiente;
      pctSum += meta.pct;
      if (o.status === "pendiente") cPend++;
      else if (o.status === "proceso") cProc++;
      else if (o.status === "terminado") cTerm++;
      else if (o.status === "entregado") cEnt++;

      if (o.status !== "entregado" && o.paymentPreference === "pendiente") {
        const total = getOrderTotals(o).total;
        const dep = Number(o.deposit) || 0;
        activeBalance += Math.max(0, total - dep);
      }
    });

    const activeCount = cPend + cProc + cTerm;
    const avgPct = sortedOrders.length ? Math.round(pctSum / sortedOrders.length) : 0;
    const salesCount = state.sales.filter(
      s => (s.clientName || "").trim().toLowerCase() === g.key
    ).length;

    return {
      ...g,
      orders: sortedOrders,
      counts: { pendiente: cPend, proceso: cProc, terminado: cTerm, entregado: cEnt },
      activeCount,
      avgPct,
      activeBalance,
      salesCount
    };
  }).sort((a, b) => {
    // Primero clientes con pedidos listos/en curso, luego los que ya completaron todo
    if (a.activeCount > 0 && b.activeCount === 0) return -1;
    if (a.activeCount === 0 && b.activeCount > 0) return 1;
    if (b.counts.terminado !== a.counts.terminado) return b.counts.terminado - a.counts.terminado;
    return b.activeCount - a.activeCount || a.name.localeCompare(b.name);
  });

  const totalClientsActive = allGroups.filter(g => g.activeCount > 0).length;
  const totalInProduction = state.orders.filter(o => o.status === "pendiente" || o.status === "proceso").length;
  const totalReady = state.orders.filter(o => o.status === "terminado").length;
  const totalDelivered = state.orders.filter(o => o.status === "entregado").length;

  // Aplicar filtro de estado (UI local)
  const filteredGroups = allGroups.map(g => {
    const visibleOrders = g.orders.filter(o => {
      if (trackingFilter === "todos") return true;
      if (trackingFilter === "activos") return o.status !== "entregado";
      return o.status === trackingFilter;
    });
    return { ...g, visibleOrders };
  }).filter(g => g.visibleOrders.length > 0);

  const qLower = trackingSearch.trim().toLowerCase();

  container.innerHTML = `
    <div class="kpi-grid-bottom" style="margin-bottom: 18px;">
      <div class="kpi-card">
        <div class="kpi-label">Clientes con pedidos activos</div>
        <div class="kpi-value">${totalClientsActive}</div>
        <div class="kpi-sub">de ${allGroups.length} cliente(s) con seguimiento</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">En producción (Pend. / Proceso)</div>
        <div class="kpi-value" style="color: var(--brand-light);">${totalInProduction}</div>
      </div>
      <div class="kpi-card ${totalReady > 0 ? 'highlight' : ''}">
        <div class="kpi-label">Listos para entregar</div>
        <div class="kpi-value green">${totalReady}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Productos entregados</div>
        <div class="kpi-value">${totalDelivered}</div>
      </div>
    </div>

    <section class="panel">
      <div class="panel-title">
        <span>Proceso de cada cliente en sus productos</span>
        <input type="search" id="searchProcesos" value="${escapeHtml(trackingSearch)}" placeholder="Buscar cliente o producto..." style="max-width: 260px;" />
      </div>

      <div class="filter-pills">
        <button class="filter-pill ${trackingFilter === 'todos' ? 'active' : ''}" onclick="setTrackingFilter('todos')">Todos (${state.orders.length})</button>
        <button class="filter-pill ${trackingFilter === 'activos' ? 'active' : ''}" onclick="setTrackingFilter('activos')">En curso (${totalInProduction + totalReady})</button>
        <button class="filter-pill ${trackingFilter === 'pendiente' ? 'active' : ''}" onclick="setTrackingFilter('pendiente')">Pendiente (${state.orders.filter(o => o.status === 'pendiente').length})</button>
        <button class="filter-pill ${trackingFilter === 'proceso' ? 'active' : ''}" onclick="setTrackingFilter('proceso')">En proceso (${state.orders.filter(o => o.status === 'proceso').length})</button>
        <button class="filter-pill ${trackingFilter === 'terminado' ? 'active' : ''}" onclick="setTrackingFilter('terminado')">Terminado (${totalReady})</button>
        <button class="filter-pill ${trackingFilter === 'entregado' ? 'active' : ''}" onclick="setTrackingFilter('entregado')">Entregado (${totalDelivered})</button>
      </div>

      ${state.orders.length === 0
        ? `
          <div style="text-align:center; padding: 24px 12px;">
            <p style="color: var(--text-muted); font-size:0.92rem; margin-bottom:14px;">
              Todavía no hay pedidos registrados para hacer seguimiento por cliente.
            </p>
            <button type="button" class="btn btn-primary" onclick="goToTab('pedidos')">
              Ir a Pedidos para cargar uno
            </button>
          </div>
        `
        : (filteredGroups.length === 0
          ? `<p style="color: var(--text-muted); font-size:0.9rem;">No hay clientes con productos en este estado.</p>`
          : filteredGroups.map(g => {
              const summaryLines = g.visibleOrders.map(o => {
                const stLabel = (statusMeta[o.status] || statusMeta.pendiente).label;
                const tUrl = o.trackToken ? ` (${buildPublicTrackUrl(o.trackToken)})` : "";
                return `• ${getOrderTotals(o).summaryText}: ${stLabel}${tUrl}`;
              }).join("\n");
              const waMsg = `¡Hola ${g.name}! 🙌 Te compartimos el estado actual de tus productos en NEA3DPRINT:\n${summaryLines}\n¡Cualquier consulta avisanos!`;
              const waSummaryLink = buildWaLink(g.phone, waMsg);

              const searchBlob = (
                g.name + " " + (g.phone || "") + " " +
                g.visibleOrders.map(o => `${getOrderTotals(o).summaryText} ${o.notes || ""}`).join(" ")
              ).toLowerCase();
              const hiddenBySearch = qLower && !searchBlob.includes(qLower);

              return `
                <div class="client-process-card ${g.counts.terminado > 0 ? 'has-ready' : ''}"
                     data-search="${escapeHtml(searchBlob)}"
                     style="${hiddenBySearch ? 'display:none;' : ''}">
                  <div class="client-process-header">
                    <div>
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span style="font-family:'Space Grotesk',sans-serif; font-size:1.05rem; font-weight:700;">
                          ${escapeHtml(g.name)}
                        </span>
                        ${g.counts.terminado > 0 ? `<span class="badge badge-green">${g.counts.terminado} listo(s)</span>` : ""}
                        ${(g.counts.pendiente + g.counts.proceso) > 0 ? `<span class="badge badge-blue">${g.counts.pendiente + g.counts.proceso} en producción</span>` : ""}
                        ${g.activeCount === 0 ? `<span class="badge badge-green">✓ Todo entregado</span>` : ""}
                      </div>
                      <div class="process-meta">
                        <span>${escapeHtml(g.phone || "Sin teléfono")}</span>
                        <span>· Avance general: <b>${g.avgPct}%</b> (${g.counts.entregado}/${g.orders.length} entregados)</span>
                        ${g.activeBalance > 0 ? `<span>· Saldo a cobrar: <b style="color:var(--yellow);">${fmtMoney(g.activeBalance)}</b></span>` : ""}
                        ${g.salesCount > 0 ? `<span>· Ventas registradas: ${g.salesCount}</span>` : ""}
                      </div>
                    </div>
                    <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                      ${waSummaryLink
                        ? `<a class="btn btn-wa" href="${waSummaryLink}" target="_blank" rel="noopener">💬 Enviar estado WA</a>`
                        : `<span style="font-size:0.76rem; color:var(--text-muted);">Sin teléfono para WA</span>`
                      }
                    </div>
                  </div>

                  <div class="client-process-items">
                    ${g.visibleOrders.map(o => {
                      const meta = statusMeta[o.status] || statusMeta.pendiente;
                      const totals = getOrderTotals(o);
                      const total = totals.total;
                      const dep = Number(o.deposit) || 0;
                      const saldo = Math.max(0, total - dep);
                      const isOverdue = o.status !== "entregado" && o.dueDate && o.dueDate < today;
                      const isDueToday = o.status !== "entregado" && o.dueDate && o.dueDate === today;

                      return `
                        <div class="process-item-row ${isOverdue ? 'is-overdue' : ''} ${o.status === 'entregado' ? 'is-done' : ''}" data-item-id="${o.id}">
                          <div class="process-item-top">
                            <div style="font-weight:700; font-size:0.95rem;">
                              <span style="color:var(--brand-light);">${escapeHtml(totals.summaryText)}</span>
                            </div>
                            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                              ${isOverdue ? `<span class="badge badge-red">⚠ Vencido (${escapeHtml(o.dueDate)})</span>` : ""}
                              ${isDueToday ? `<span class="badge badge-yellow">Entrega hoy</span>` : ""}
                              <span class="badge ${meta.badge}">${meta.label} · ${meta.pct}%</span>
                            </div>
                          </div>

                          <div class="process-meta">
                            <span>Entrega: <b>${escapeHtml(o.dueDate || "Sin fecha")}</b></span>
                            <span>· Total: <b>${fmtMoney(total)}</b></span>
                            ${dep > 0 ? `<span>· Seña: <span style="color:var(--green);">${fmtMoney(dep)}</span> (Resta ${fmtMoney(saldo)})</span>` : ""}
                            ${o.notes ? `<span>· Nota: <i>${escapeHtml(o.notes)}</i></span>` : ""}
                          </div>

                          <div class="layer-progress" title="Avance de capas: ${meta.pct}%" style="margin: 8px 0 9px;">
                            <div class="layer-fill ${o.status === 'entregado' ? 'done' : ''}" style="width: ${meta.pct}%;"></div>
                          </div>

                          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div class="status-steps">
                              <button class="step-btn ${o.status === 'pendiente' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'pendiente')">
                                ${o.status === 'pendiente' ? '✓ ' : ''}1. Pendiente
                              </button>
                              <button class="step-btn ${o.status === 'proceso' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'proceso')">
                                ${o.status === 'proceso' ? '✓ ' : ''}2. En proceso
                              </button>
                              <button class="step-btn ${o.status === 'terminado' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'terminado')">
                                ${o.status === 'terminado' ? '✓ ' : ''}3. Terminado
                              </button>
                              <button class="step-btn entregado ${o.status === 'entregado' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'entregado')">
                                ${o.status === 'entregado' ? '✓ ' : ''}4. Entregado
                              </button>
                            </div>
                            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                              <button type="button" class="btn btn-secondary btn-sm" onclick="copyOrderTrackLink('${o.id}')" title="Copiar link público de seguimiento">
                                🔗 Link
                              </button>
                              ${o.generatedSaleId
                                ? `<span style="font-size:0.75rem; color:var(--green);">✓ Ya registrado en Ventas</span>`
                                : ""
                              }
                            </div>
                          </div>
                        </div>
                      `;
                    }).join("")}
                  </div>
                </div>
              `;
            }).join(""))
      }
    </section>
  `;

  const searchEl = document.getElementById("searchProcesos");
  if (searchEl) {
    searchEl.addEventListener("input", (e) => {
      trackingSearch = e.target.value;
      const q = trackingSearch.trim().toLowerCase();
      container.querySelectorAll(".client-process-card").forEach(card => {
        const match = card.dataset.search.includes(q);
        const wasHidden = card.style.display === "none";
        card.style.display = match ? "" : "none";
        if (match && wasHidden) animateEl(card, "fadeIn", "animate__faster");
      });
    });
  }
}

window.setTrackingFilter = function(f) {
  trackingFilter = f;
  queueAnim("filter-change");
  refreshAll();
};

window.goToTab = function(tabName) {
  const btn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
  if (btn) btn.click();
};

