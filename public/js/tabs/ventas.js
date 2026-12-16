// =========================================================================
// 2. PESTAÑA VENTAS
// =========================================================================
function renderVentas(container) {
  const defaultDate = (selectedPeriod !== "todo" && selectedPeriod !== todayISO().slice(0, 7))
    ? `${selectedPeriod}-01`
    : todayISO();

  const originalIdx = new Map(state.sales.map((s, idx) => [s, idx]));
  const filtered = state.sales
    .filter(s => selectedPeriod === "todo" || (s.date || "").slice(0, 7) === selectedPeriod)
    .sort((a, b) => {
      const byDate = (b.date || "").localeCompare(a.date || "");
      if (byDate !== 0) return byDate;
      const tsDiff = (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0);
      if (tsDiff !== 0) return tsDiff;
      return (originalIdx.get(b) || 0) - (originalIdx.get(a) || 0);
    });

  container.innerHTML = `
    <section class="panel">
      <div class="panel-title">Nueva venta</div>
      <form id="formSale">
        <div class="form-grid">
          <div class="field">
            <label>Fecha</label>
            <input type="date" id="saleDate" value="${defaultDate}" required />
          </div>
          <div class="field">
            <label>Producto</label>
            <input type="text" id="saleProduct" list="dlProducts" placeholder="Ej: Chop 1 litro" required autocomplete="off" />
          </div>
          <div class="field">
            <label>Cantidad</label>
            <input type="number" id="saleQty" min="1" value="1" required />
          </div>
          <div class="field">
            <label>Precio unitario ($)</label>
            <input type="number" id="salePrice" min="0" step="1" placeholder="0" required />
          </div>
          <div class="field">
            <label>Costo unitario ($)</label>
            <input type="number" id="saleCost" min="0" step="1" value="0" />
          </div>
          <div class="field">
            <label>Cliente (opcional)</label>
            <input type="text" id="saleClient" list="dlClients" placeholder="Nombre" autocomplete="off" />
          </div>
          <div class="field">
            <label>Teléfono WhatsApp</label>
            <input type="tel" id="salePhone" placeholder="Ej: 3794..." autocomplete="off" />
          </div>
          <div class="field">
            <label>Medio de pago</label>
            <select id="salePayment">
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="mixto">Mixto (Efectivo + Transf.)</option>
              <option value="pendiente">Pendiente (Fiado / A cobrar)</option>
            </select>
          </div>
          <div class="field hidden" id="wrapCashPart">
            <label>Monto en Efectivo ($)</label>
            <input type="number" id="saleCashPart" min="0" value="0" />
          </div>
          <div class="field">
            <label>Descontar insumo del stock</label>
            <select id="saleStockId">
              <option value="">— No descontar —</option>
              ${state.stock.map(st => `<option value="${st.id}">${escapeHtml(st.name)} (hay ${st.qty})</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Unid. insumo por c/u</label>
            <input type="number" id="saleStockMult" min="1" value="1" />
          </div>
          <div class="field">
            <button type="submit" class="btn btn-primary" style="width:100%; height:39px;">+ Registrar venta</button>
          </div>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-title">
        <span>Listado de ventas (${filtered.length})</span>
      </div>
      ${filtered.length === 0
        ? `<p style="color: var(--text-muted); font-size:0.9rem;">No hay ventas cargadas en este período.</p>`
        : renderSalesTableHTML(filtered)
      }
    </section>
  `;

  // Autocompletar producto -> precio, costo e insumo
  document.getElementById("saleProduct").addEventListener("input", (e) => {
    const prd = state.products.find(p => p.name.toLowerCase() === e.target.value.trim().toLowerCase());
    if (prd) {
      const pEl = document.getElementById("salePrice");
      const cEl = document.getElementById("saleCost");
      const sEl = document.getElementById("saleStockId");
      const mEl = document.getElementById("saleStockMult");
      pEl.value = prd.price;
      cEl.value = prd.cost;
      sEl.value = prd.stockId || "";
      mEl.value = prd.stockPerUnit || 1;
      [pEl, cEl, sEl, mEl].forEach(el => animateEl(el, "pulse", "animate__faster"));
    }
  });

  // Autocompletar cliente -> teléfono
  document.getElementById("saleClient").addEventListener("input", (e) => {
    const phone = findClientPhone(e.target.value);
    if (phone) {
      const phEl = document.getElementById("salePhone");
      phEl.value = phone;
      animateEl(phEl, "pulse", "animate__faster");
    }
  });

  // Mostrar campo efectivo cuando elige Mixto
  document.getElementById("salePayment").addEventListener("change", (e) => {
    const wrap = document.getElementById("wrapCashPart");
    const isMixto = e.target.value === "mixto";
    wrap.classList.toggle("hidden", !isMixto);
    if (isMixto) animateEl(wrap, "fadeInDown", "animate__faster");
  });

  document.getElementById("formSale").addEventListener("submit", (e) => {
    e.preventDefault();
    const qty = Math.max(1, Number(document.getElementById("saleQty").value) || 1);
    const stockId = document.getElementById("saleStockId").value;
    const stockMult = Math.max(1, Number(document.getElementById("saleStockMult").value) || 1);
    const stockDeducted = stockId ? qty * stockMult : 0;

    const clientName = document.getElementById("saleClient").value.trim();
    const clientPhone = document.getElementById("salePhone").value.trim();
    upsertClientFromOperation(clientName, clientPhone);

    const newSale = {
      id: uid("vta"),
      date: document.getElementById("saleDate").value,
      createdAtMs: Date.now(),
      product: document.getElementById("saleProduct").value.trim(),
      qty,
      unitPrice: Number(document.getElementById("salePrice").value) || 0,
      unitCost: Number(document.getElementById("saleCost").value) || 0,
      clientName,
      clientPhone,
      paymentMethod: document.getElementById("salePayment").value,
      cashPart: Number(document.getElementById("saleCashPart").value) || 0,
      depositPaid: 0,
      stockId,
      stockDeducted
    };

    if (stockId && stockDeducted > 0) {
      adjustStockQty(stockId, -stockDeducted);
    }

    state.sales.push(newSale);
    queueAnim("item-added", newSale.id);
    saveState();
  });
}

function renderSalesTableHTML(salesList) {
  // Si el período es "todo", agrupar visualmente o mostrar mes
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Borrar</th>
            <th>Fecha</th>
            <th>Producto</th>
            <th>Cliente</th>
            <th class="num">Total</th>
            <th class="num">Costo</th>
            <th class="num">Ganancia</th>
            <th>Pago</th>
          </tr>
        </thead>
        <tbody>
          ${(() => {
            let lastYM = null;
            return salesList.map(s => {
              const ym = (s.date || "").slice(0, 7);
              let groupHeader = "";
              if (selectedPeriod === "todo" && ym && ym !== lastYM) {
                lastYM = ym;
                const mTotal = salesList
                  .filter(x => (x.date || "").slice(0, 7) === ym)
                  .reduce((acc, x) => acc + getSaleFinancials(x).totalSale, 0);
                groupHeader = `<tr style="background:rgba(96,165,250,0.12);"><td colspan="8" style="font-weight:700; color:var(--brand-light);">${formatMonthLabel(ym)} — Total: ${fmtMoney(mTotal)}</td></tr>`;
              }
              const fin = getSaleFinancials(s);
              const margin = fin.totalSale - fin.totalCost;
              const isConfirming = confirmDeleteId === s.id;
              const phone = s.clientPhone || findClientPhone(s.clientName);
              const saleDesc = s.isMultiItemOrder ? s.product : `${s.qty}x ${s.product}`;
              const waPending = s.paymentMethod === "pendiente"
                ? buildWaLink(phone, `¡Hola ${s.clientName || ""}! 🙌 Te escribo de NEA3DPRINT por el saldo pendiente de ${fmtMoney(fin.pending)} (${saleDesc}). Avisame cuando puedas, ¡gracias!`)
                : null;

              let payBadge = "";
              if (s.paymentMethod === "efectivo") payBadge = `<span class="badge badge-green">Efectivo</span>`;
              else if (s.paymentMethod === "transferencia") payBadge = `<span class="badge badge-blue">Transferencia</span>`;
              else if (s.paymentMethod === "mixto") payBadge = `<span class="badge badge-yellow">Mixto (Ef: ${fmtMoney(fin.paidCash)})</span>`;
              else if (s.paymentMethod === "pendiente") {
                payBadge = `
                  <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
                    <span class="badge badge-red">Debe ${fmtMoney(fin.pending)}</span>
                    <button class="btn btn-success btn-sm" onclick="markSalePaid('${s.id}', 'efectivo')">Efec.</button>
                    <button class="btn btn-success btn-sm" onclick="markSalePaid('${s.id}', 'transferencia')">Transf.</button>
                    ${waPending ? `<a class="btn btn-wa btn-sm" href="${waPending}" target="_blank" rel="noopener">WA</a>` : ""}
                  </div>
                `;
              }

              return groupHeader + `
                <tr data-item-id="${s.id}" class="${s.paymentMethod === 'pendiente' ? 'row-pending' : ''}">
                  <td>
                    <button type="button" class="btn btn-danger ${isConfirming ? 'confirming' : ''}" onclick="handleDeleteSale('${s.id}')">
                      ${isConfirming ? "Confirmar" : "Borrar"}
                    </button>
                  </td>
                  <td>${escapeHtml(s.date)}</td>
                  <td>${s.isMultiItemOrder ? escapeHtml(s.product) : `<b>${s.qty}x</b> ${escapeHtml(s.product)}`}</td>
                  <td>${escapeHtml(s.clientName || "—")}</td>
                  <td class="num"><b>${fmtMoney(fin.totalSale)}</b></td>
                  <td class="num" style="color:var(--text-muted);">${fmtMoney(fin.totalCost)}</td>
                  <td class="num" style="color:${margin >= 0 ? 'var(--green)' : 'var(--red)'};">${fmtMoney(margin)}</td>
                  <td>${payBadge}</td>
                </tr>
              `;
            }).join("");
          })()}
        </tbody>
      </table>
    </div>
  `;
}

window.markSalePaid = function(saleId, method) {
  const s = state.sales.find(x => x.id === saleId);
  if (!s) return;
  if (s.depositPaid > 0 && s.depositMethod && s.depositMethod !== method) {
    // Si había pagado seña por otro medio, convertir a mixto respetando ambos
    const total = (Number(s.qty) || 1) * (Number(s.unitPrice) || 0);
    s.paymentMethod = "mixto";
    s.cashPart = s.depositMethod === "efectivo" ? s.depositPaid : (total - s.depositPaid);
  } else {
    s.paymentMethod = method;
  }
  s.depositPaid = 0;
  if (activeTab === "resumen") queueAnim("period-change");
  else queueAnim("item-updated", saleId, "celebrate");
  saveState();
};

window.handleDeleteSale = function(saleId) {
  if (confirmDeleteId !== saleId) {
    confirmDeleteId = saleId;
    queueAnim("confirm-delete");
    refreshAll();
    return;
  }
  const idx = state.sales.findIndex(s => s.id === saleId);
  if (idx !== -1) {
    const sale = state.sales[idx];
    // Devolver stock si había descontado (soporta 1 o múltiples insumos)
    applySaleStockDeductions(sale, 1);
    // Si provenía de un pedido, limpiar referencia para que el pedido siga entregado sin vínculo roto
    const linkedOrder = state.orders.find(o => o.generatedSaleId === sale.id);
    if (linkedOrder) linkedOrder.generatedSaleId = null;

    state.sales.splice(idx, 1);
  }
  confirmDeleteId = null;
  queueAnim("item-deleted");
  saveState();
};

