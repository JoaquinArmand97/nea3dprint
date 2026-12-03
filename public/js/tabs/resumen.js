// =========================================================================
// 1. PESTAÑA RESUMEN
// =========================================================================
function renderResumen(container, timeline) {
  const current = selectedPeriod === "todo"
    ? timeline.total
    : (timeline.byMonth[selectedPeriod] || timeline.total);

  const reservePct = Number(state.settings.reservePct) || 0;

  // Ventas pendientes globales o del período
  const pendingSales = state.sales.filter(s => {
    if (s.paymentMethod !== "pendiente") return false;
    if (selectedPeriod === "todo") return true;
    return (s.date || "").slice(0, 7) === selectedPeriod;
  });

  const lowStock = state.stock.filter(s => Number(s.qty) <= Number(s.min));

  // Últimos 12 meses con actividad (o mes actual si todo está vacío)
  const activeMonths = timeline.months.filter(ym => timeline.byMonth[ym].hasActivity);
  const chartMonths = (activeMonths.length ? activeMonths : [selectedPeriod === "todo" ? todayISO().slice(0, 7) : selectedPeriod]).slice(-12);

  let maxBarVal = 1;
  chartMonths.forEach(ym => {
    const m = timeline.byMonth[ym];
    if (!m) return;
    maxBarVal = Math.max(maxBarVal, m.vendido, Math.max(0, m.ganancia), m.inversion, m.retiros);
  });

  const pendingHtml = pendingSales.length > 0 ? `
    <section class="panel danger-border">
      <div class="panel-title">
        <span style="color: var(--red);">⏳ Pendientes de cobro (${pendingSales.length})</span>
        <span style="font-size: 0.85rem; color: var(--text-muted);">Marcá cómo te pagaron para sumarlo a Ganancia y Disponible</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Producto</th>
              <th class="num">Falta cobrar</th>
              <th>Acciones rápidas</th>
            </tr>
          </thead>
          <tbody>
            ${pendingSales.map(s => {
              const fin = getSaleFinancials(s);
              const phone = s.clientPhone || findClientPhone(s.clientName);
              const waUrl = buildWaLink(
                phone,
                `¡Hola ${s.clientName || ""}! 🙌 Te escribo de NEA3DPRINT para recordarte cuando puedas el saldo pendiente de ${fmtMoney(fin.pending)} por ${s.qty}x ${s.product}. ¡Muchas gracias!`
              );
              return `
                <tr class="row-pending">
                  <td>${escapeHtml(s.date)}</td>
                  <td><b>${escapeHtml(s.clientName || "Sin agendar")}</b></td>
                  <td>${s.qty}x ${escapeHtml(s.product)}</td>
                  <td class="num" style="color: var(--red); font-weight: 700;">${fmtMoney(fin.pending)}</td>
                  <td style="display: flex; gap: 6px; flex-wrap: wrap;">
                    <button class="btn btn-success" onclick="markSalePaid('${s.id}', 'efectivo')">Efectivo</button>
                    <button class="btn btn-success" onclick="markSalePaid('${s.id}', 'transferencia')">Transf.</button>
                    ${waUrl ? `<a class="btn btn-wa" href="${waUrl}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </section>
  ` : "";

  const prevColorClass = current.vieneMesAnterior > 0 ? "green" : (current.vieneMesAnterior < 0 ? "red" : "");
  const dispColorClass = current.disponible >= 0 ? "green" : "red";

  container.innerHTML = `
    <!-- FILA SUPERIOR DE 5 TARJETAS -->
    <div class="kpi-grid-top">
      <div class="kpi-card">
        <div class="kpi-label">Vendido</div>
        <div class="kpi-value">${fmtMoney(current.vendido)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Cobrado</div>
        <div class="kpi-value green">${fmtMoney(current.cobrado)}</div>
        <div class="kpi-sub">Efectivo ${fmtMoney(current.efectivo)} · Transf. ${fmtMoney(current.transferencia)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Por cobrar</div>
        <div class="kpi-value ${current.porCobrar > 0 ? "red" : ""}">${fmtMoney(current.porCobrar)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Inversión (filamento, insumos, equipos)</div>
        <div class="kpi-value">${fmtMoney(current.inversion)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Ganancia (venta menos costo)</div>
        <div class="kpi-value ${current.ganancia >= 0 ? "green" : "red"}">${fmtMoney(current.ganancia)}</div>
      </div>
    </div>

    <!-- FILA INFERIOR DE 4 TARJETAS -->
    <div class="kpi-grid-bottom">
      <div class="kpi-card">
        <div class="kpi-label">Reserva para reinvertir (${reservePct}%)</div>
        <div class="kpi-value">${fmtMoney(current.reserva)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Retiros personales</div>
        <div class="kpi-value">${fmtMoney(current.retiros)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${selectedPeriod === "todo" ? "Arrastre inicial" : "Viene del mes anterior"}</div>
        <div class="kpi-value ${prevColorClass}">${fmtMoney(current.vieneMesAnterior)}</div>
      </div>
      <div class="kpi-card highlight">
        <div class="kpi-label">Disponible para usar ${selectedPeriod === "todo" ? "(acumulado total)" : "(con lo del mes anterior)"}</div>
        <div class="kpi-value ${dispColorClass}">${fmtMoney(current.disponible)}</div>
      </div>
    </div>

    ${pendingHtml}

    <!-- GRÁFICO Y TABLA EVOLUCIÓN POR MES -->
    <section class="panel">
      <div class="panel-title">Evolución por mes</div>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-box" style="background:#60a5fa;"></span> Ventas</span>
        <span class="legend-item"><span class="legend-box" style="background:#4ade80;"></span> Ganancia</span>
        <span class="legend-item"><span class="legend-box" style="background:#facc15;"></span> Inversión</span>
        <span class="legend-item"><span class="legend-box" style="background:#fb7185;"></span> Retiros</span>
      </div>

      <div class="bars-stage">
        ${chartMonths.map(ym => {
          const m = timeline.byMonth[ym] || { vendido: 0, ganancia: 0, inversion: 0, retiros: 0 };
          const hV = Math.max(3, Math.round((m.vendido / maxBarVal) * 160));
          const hG = Math.max(3, Math.round((Math.max(0, m.ganancia) / maxBarVal) * 160));
          const hI = Math.max(3, Math.round((m.inversion / maxBarVal) * 160));
          const hR = Math.max(3, Math.round((m.retiros / maxBarVal) * 160));
          return `
            <div class="month-bar-col" title="${formatMonthLabel(ym)}">
              <div class="bar-cluster">
                <div class="bar" style="height:${hV}px; background:#60a5fa;" title="Ventas: ${fmtMoney(m.vendido)}"></div>
                <div class="bar" style="height:${hG}px; background:#4ade80;" title="Ganancia: ${fmtMoney(m.ganancia)}"></div>
                <div class="bar" style="height:${hI}px; background:#facc15;" title="Inversión: ${fmtMoney(m.inversion)}"></div>
                <div class="bar" style="height:${hR}px; background:#fb7185;" title="Retiros: ${fmtMoney(m.retiros)}"></div>
              </div>
              <div class="month-bar-label">${formatShortMonth(ym)}</div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Mes</th>
              <th class="num">Ventas</th>
              <th class="num">Ganancia</th>
              <th class="num">Inversión</th>
              <th class="num">Retiros</th>
              <th class="num">Disponible acumulado</th>
              <th class="num">Por cobrar</th>
            </tr>
          </thead>
          <tbody>
            ${chartMonths.map(ym => {
              const m = timeline.byMonth[ym];
              return `
                <tr>
                  <td><b>${formatMonthLabel(ym)}</b></td>
                  <td class="num">${fmtMoney(m.vendido)}</td>
                  <td class="num" style="color: var(--green);">${fmtMoney(m.ganancia)}</td>
                  <td class="num">${fmtMoney(m.inversion)}</td>
                  <td class="num">${fmtMoney(m.retiros)}</td>
                  <td class="num" style="font-weight:700; color:${m.disponible >= 0 ? '#fff' : 'var(--red)'};">${fmtMoney(m.disponible)}</td>
                  <td class="num">${fmtMoney(m.porCobrar)}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </section>

    <!-- RESERVA PARA REINVERTIR -->
    <section class="panel">
      <div class="panel-title">Reserva para reinvertir</div>
      <div style="max-width: 220px;">
        <label style="font-size: 0.8rem; color: var(--text-muted); display:block; margin-bottom:6px;">
          % de la ganancia que se guarda para el negocio
        </label>
        <input type="number" id="inputReservePct" min="0" max="100" value="${reservePct}" />
      </div>
      <p class="helper-text">
        La ganancia es la venta menos el costo, solo de lo ya cobrado; la inversión se muestra aparte y no se resta de la ganancia; lo pendiente aparece aparte como “Por cobrar”.<br><br>
        Lo que no uses en un mes pasa solo al mes siguiente. Si te pasás, el mes siguiente arranca con ese saldo en rojo.<br><br>
        Disponible = viene del mes anterior + ganancia − reserva − retiros personales. Los retiros se cargan en Gastos con la categoría “Retiro personal”.
      </p>
    </section>

    <!-- STOCK BAJO -->
    <section class="panel ${lowStock.length ? 'danger-border' : ''}">
      <div class="panel-title">Stock bajo</div>
      ${lowStock.length === 0
        ? `<p style="color: var(--green); font-size: 0.9rem;">✓ Todos los insumos están por encima del mínimo.</p>`
        : `<div style="display:flex; flex-direction:column; gap:7px;">
            ${lowStock.map(item => `
              <div style="color: var(--red); font-size: 0.92rem;">
                ⚠ ${escapeHtml(item.name)}: quedan <b>${item.qty} u</b> (mínimo ${item.min})
              </div>
            `).join("")}
           </div>`
      }
    </section>

    <!-- COPIA DE SEGURIDAD E IMPORTACIÓN -->
    <section class="panel">
      <details>
        <summary>Copia de seguridad y migración rápida</summary>
        <div style="margin-top: 14px; display: flex; flex-direction: column; gap: 12px;">
          <p class="helper-text" style="margin-top:0;">
            Aunque tus datos se sincronizan en Cloudflare, podés copiar o descargar un respaldo completo cuando quieras, o restaurar una copia anterior.
          </p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" onclick="exportBackupCopy()">Copiar respaldo al portapapeles</button>
            <button type="button" class="btn btn-secondary" onclick="downloadBackupFile()">Descargar archivo .json</button>
            <button type="button" class="btn btn-secondary" onclick="loadOctubreSeed()">Cargar cierre Octubre 2026 ($669.310 disp.)</button>
          </div>
          <div class="field" style="margin-top:6px;">
            <label>Pegar texto de copia de seguridad para restaurar / importar:</label>
            <textarea id="importJsonArea" rows="3" placeholder='Pegá acá el JSON de tu copia de seguridad...'></textarea>
          </div>
          <div>
            <button type="button" class="btn btn-danger" style="padding: 8px 14px;" onclick="importBackupFromText()">Importar y reemplazar datos</button>
          </div>
        </div>
      </details>
    </section>
  `;

  document.getElementById("inputReservePct").addEventListener("change", (e) => {
    state.settings.reservePct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
    queueAnim("period-change");
    saveState();
  });

  const backupDetails = container.querySelector("details");
  if (backupDetails) {
    backupDetails.addEventListener("toggle", () => {
      if (backupDetails.open) {
        const inner = backupDetails.querySelector("div");
        if (inner) animateEl(inner, "fadeIn", "animate__faster");
      }
    });
  }
}

