// =========================================================================
// 3. PESTAÑA PEDIDOS (CON CAPAS 3D, AUTO-VENTA Y AVISO WHATSAPP)
// =========================================================================
function renderPedidos(container) {
  const counts = {
    todos: state.orders.length,
    pendiente: state.orders.filter(o => o.status === "pendiente").length,
    proceso: state.orders.filter(o => o.status === "proceso").length,
    terminado: state.orders.filter(o => o.status === "terminado").length,
    entregado: state.orders.filter(o => o.status === "entregado").length
  };

  const filtered = state.orders
    .filter(o => orderFilter === "todos" || o.status === orderFilter)
    .sort((a, b) => {
      if (a.status === "entregado" && b.status !== "entregado") return 1;
      if (a.status !== "entregado" && b.status === "entregado") return -1;
      return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
    });

  const editing = editingOrderId ? state.orders.find(o => o.id === editingOrderId) : null;
  if (editingOrderId && !editing) editingOrderId = null;

  container.innerHTML = `
    <section class="panel" ${editing ? 'style="border-color: var(--brand-light);"' : ''}>
      <div class="panel-title">
        <span>${editing ? `Editar pedido ${editing.orderCode ? `(${escapeHtml(editing.orderCode)})` : ""}` : "Nuevo pedido"}</span>
        ${editing ? `<span class="badge badge-blue">Editando todos los campos</span>` : ""}
      </div>
      <form id="formOrder">
        <div class="form-grid">
          <div class="field">
            <label>Cliente</label>
            <input type="text" id="ordClient" list="dlClients" value="${editing ? escapeHtml(editing.clientName) : ''}" placeholder="Nombre del cliente" required autocomplete="off" />
          </div>
          <div class="field">
            <label>Teléfono WhatsApp</label>
            <input type="tel" id="ordPhone" value="${editing ? escapeHtml(editing.clientPhone || '') : ''}" placeholder="Ej: 3794..." autocomplete="off" />
          </div>
          <div class="field">
            <label>Producto / Trabajo</label>
            <input type="text" id="ordProduct" list="dlProducts" value="${editing ? escapeHtml(editing.product) : ''}" placeholder="Ej: Chop Boca Paredes" required autocomplete="off" />
          </div>
          <div class="field">
            <label>Cantidad</label>
            <input type="number" id="ordQty" min="1" value="${editing ? (Number(editing.qty) || 1) : 1}" required />
          </div>
          <div class="field">
            <label>Precio unitario ($)</label>
            <input type="number" id="ordPrice" min="0" value="${editing ? (Number(editing.unitPrice) || 0) : ''}" placeholder="0" required />
          </div>
          <div class="field">
            <label>Costo unitario ($)</label>
            <input type="number" id="ordCost" min="0" value="${editing ? (Number(editing.unitCost) || 0) : 0}" />
          </div>
          <div class="field">
            <label>Seña entregada ($)</label>
            <input type="number" id="ordDeposit" min="0" value="${editing ? (Number(editing.deposit) || 0) : 0}" />
          </div>
          <div class="field">
            <label>Pago al entregar</label>
            <select id="ordPayment">
              <option value="pendiente" ${!editing || editing.paymentPreference === 'pendiente' ? 'selected' : ''}>Pendiente (se cobra al entregar)</option>
              <option value="efectivo" ${editing && editing.paymentPreference === 'efectivo' ? 'selected' : ''}>Ya pagado / Efectivo</option>
              <option value="transferencia" ${editing && editing.paymentPreference === 'transferencia' ? 'selected' : ''}>Ya pagado / Transferencia</option>
            </select>
          </div>
          <div class="field">
            <label>Fecha de entrega</label>
            <input type="date" id="ordDue" value="${editing ? escapeHtml(editing.dueDate || '') : todayISO()}" />
          </div>
          <div class="field">
            <label>Insumo vinculado</label>
            <select id="ordStockId">
              <option value="">— Ninguno —</option>
              ${state.stock.map(st => `<option value="${st.id}" ${editing && editing.stockId === st.id ? 'selected' : ''}>${escapeHtml(st.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Unid. insumo por c/u</label>
            <input type="number" id="ordStockMult" min="1" value="${editing ? (Number(editing.stockPerUnit) || 1) : 1}" />
          </div>
          ${editing ? `
            <div class="field">
              <label>Estado del pedido</label>
              <select id="ordStatus">
                <option value="pendiente" ${editing.status === 'pendiente' ? 'selected' : ''}>Pendiente</option>
                <option value="proceso" ${editing.status === 'proceso' ? 'selected' : ''}>En proceso</option>
                <option value="terminado" ${editing.status === 'terminado' ? 'selected' : ''}>Terminado</option>
                <option value="entregado" ${editing.status === 'entregado' ? 'selected' : ''}>Entregado</option>
              </select>
            </div>
          ` : ""}
          <div class="field">
            <label>Notas (colores, diseño)</label>
            <input type="text" id="ordNotes" value="${editing ? escapeHtml(editing.notes || '') : ''}" placeholder="Detalles..." />
          </div>
          <div class="field" style="display:flex; flex-direction:row; gap:8px;">
            <button type="submit" class="btn btn-primary" style="flex:1; height:39px;">
              ${editing ? "Guardar cambios" : "+ Agendar pedido"}
            </button>
            ${editing ? `<button type="button" class="btn btn-secondary" onclick="cancelEditOrder()">Cancelar</button>` : ""}
          </div>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-title">Control de pedidos</div>
      <div class="filter-pills">
        <button class="filter-pill ${orderFilter === 'todos' ? 'active' : ''}" onclick="setOrderFilter('todos')">Todos (${counts.todos})</button>
        <button class="filter-pill ${orderFilter === 'pendiente' ? 'active' : ''}" onclick="setOrderFilter('pendiente')">Pendientes (${counts.pendiente})</button>
        <button class="filter-pill ${orderFilter === 'proceso' ? 'active' : ''}" onclick="setOrderFilter('proceso')">En proceso (${counts.proceso})</button>
        <button class="filter-pill ${orderFilter === 'terminado' ? 'active' : ''}" onclick="setOrderFilter('terminado')">Terminados (${counts.terminado})</button>
        <button class="filter-pill ${orderFilter === 'entregado' ? 'active' : ''}" onclick="setOrderFilter('entregado')">Entregados (${counts.entregado})</button>
      </div>

      ${filtered.length === 0
        ? `<p style="color: var(--text-muted); font-size:0.9rem;">No hay pedidos en este estado.</p>`
        : filtered.map(o => renderOrderCardHTML(o)).join("")
      }
    </section>
  `;

  document.getElementById("ordProduct").addEventListener("input", (e) => {
    const prd = state.products.find(p => p.name.toLowerCase() === e.target.value.trim().toLowerCase());
    if (prd) {
      const pEl = document.getElementById("ordPrice");
      const cEl = document.getElementById("ordCost");
      const sEl = document.getElementById("ordStockId");
      const mEl = document.getElementById("ordStockMult");
      pEl.value = prd.price;
      cEl.value = prd.cost;
      sEl.value = prd.stockId || "";
      if (mEl) mEl.value = prd.stockPerUnit || 1;
      document.getElementById("ordProduct").dataset.mult = prd.stockPerUnit || 1;
      [pEl, cEl, sEl, mEl].forEach(el => animateEl(el, "pulse", "animate__faster"));
    }
  });

  document.getElementById("ordClient").addEventListener("input", (e) => {
    const phone = findClientPhone(e.target.value);
    if (phone) {
      const phEl = document.getElementById("ordPhone");
      phEl.value = phone;
      animateEl(phEl, "pulse", "animate__faster");
    }
  });

  document.getElementById("formOrder").addEventListener("submit", (e) => {
    e.preventDefault();
    const clientName = document.getElementById("ordClient").value.trim();
    const clientPhone = document.getElementById("ordPhone").value.trim();
    upsertClientFromOperation(clientName, clientPhone);

    const prodName = document.getElementById("ordProduct").value.trim();
    const matchedPrd = state.products.find(p => p.name.toLowerCase() === prodName.toLowerCase());
    const stockMultInput = Number(document.getElementById("ordStockMult").value);
    const stockPerUnit = Math.max(1, stockMultInput || (matchedPrd ? (matchedPrd.stockPerUnit || 1) : 1));

    const updatedFields = {
      clientName,
      clientPhone,
      product: prodName,
      qty: Math.max(1, Number(document.getElementById("ordQty").value) || 1),
      unitPrice: Math.max(0, Number(document.getElementById("ordPrice").value) || 0),
      unitCost: Math.max(0, Number(document.getElementById("ordCost").value) || 0),
      deposit: Math.max(0, Number(document.getElementById("ordDeposit").value) || 0),
      paymentPreference: document.getElementById("ordPayment").value,
      dueDate: document.getElementById("ordDue").value,
      stockId: document.getElementById("ordStockId").value,
      stockPerUnit,
      notes: document.getElementById("ordNotes").value.trim()
    };

    if (editingOrderId) {
      const editedId = editingOrderId;
      const o = state.orders.find(x => x.id === editedId);
      if (o) {
        const prevStatus = o.status;
        const statusSelect = document.getElementById("ordStatus");
        const nextStatus = statusSelect ? statusSelect.value : prevStatus;

        Object.assign(o, updatedFields);
        ensureOrderTrackInfo(o);

        if (nextStatus !== prevStatus) {
          o.status = nextStatus;
          if (nextStatus === "entregado" && !o.generatedSaleId) {
            createSaleFromOrder(o.id, true);
          } else if (prevStatus === "entregado" && nextStatus !== "entregado" && o.generatedSaleId) {
            const sIdx = state.sales.findIndex(s => s.id === o.generatedSaleId);
            if (sIdx !== -1) {
              const sale = state.sales[sIdx];
              if (sale.stockId && sale.stockDeducted) {
                adjustStockQty(sale.stockId, Number(sale.stockDeducted));
              }
              state.sales.splice(sIdx, 1);
            }
            o.generatedSaleId = null;
          }
        } else if (o.generatedSaleId) {
          syncOrderToGeneratedSale(o);
        }
      }
      editingOrderId = null;
      queueAnim("item-updated", editedId);
      saveState();
      return;
    }

    const newOrderId = uid("ped");
    const trackToken = generateTrackToken();
    const orderCode = "PED-" + trackToken.slice(0, 5).toUpperCase();

    state.orders.push({
      id: newOrderId,
      orderCode,
      trackToken,
      createdAt: todayISO(),
      ...updatedFields,
      status: "pendiente",
      generatedSaleId: null
    });
    queueAnim("item-added", newOrderId);
    saveState();
  });
}

function renderOrderCardHTML(o) {
  const total = (Number(o.qty) || 1) * (Number(o.unitPrice) || 0);
  const deposit = Number(o.deposit) || 0;
  const saldo = Math.max(0, total - deposit);
  const pctMap = { pendiente: 25, proceso: 50, terminado: 75, entregado: 100 };
  const pct = pctMap[o.status] || 25;

  const trackUrl = o.trackToken ? buildPublicTrackUrl(o.trackToken) : "";
  const phone = o.clientPhone || findClientPhone(o.clientName);
  let waText = "";
  if (o.status === "terminado") {
    waText = `¡Hola ${o.clientName}! 🙌 Te escribimos de NEA3DPRINT. Tu pedido (${o.qty}x ${o.product}) ya está TERMINADO y listo para entregar.${saldo > 0 && o.paymentPreference === 'pendiente' ? ` El saldo restante al retirar es de ${fmtMoney(saldo)}.` : ''}${trackUrl ? ` Podés ver el detalle acá: ${trackUrl}` : ''} ¡Avisanos para coordinar!`;
  } else {
    waText = `¡Hola ${o.clientName}! Te escribimos de NEA3DPRINT por tu pedido de ${o.qty}x ${o.product}.${trackUrl ? ` Podés seguir el estado en vivo acá: ${trackUrl}` : ''}`;
  }
  const waLink = buildWaLink(phone, waText);
  const isConfirming = confirmDeleteId === o.id;
  const isEditingThis = editingOrderId === o.id;

  return `
    <div class="order-card ${isEditingThis ? 'editing-active' : ''}" data-item-id="${o.id}">
      <div class="order-header">
        <div>
          <div style="font-size: 1rem; font-weight: 700; display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
            <span>${escapeHtml(o.clientName)} · <span style="color: var(--brand-light);">${o.qty}x ${escapeHtml(o.product)}</span></span>
            ${o.orderCode ? `<span class="badge badge-blue" style="font-size:0.7rem;">${escapeHtml(o.orderCode)}</span>` : ""}
          </div>
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 3px;">
            Entrega: <b>${escapeHtml(o.dueDate || "Sin fecha")}</b>
            · Total: <b>${fmtMoney(total)}</b>
            ${deposit > 0 ? ` · Seña: <span style="color:var(--green);">${fmtMoney(deposit)}</span> (Resta ${fmtMoney(saldo)})` : ""}
            ${o.notes ? ` · Nota: <i>${escapeHtml(o.notes)}</i>` : ""}
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="startEditOrder('${o.id}')" title="Editar todos los campos del pedido">
            ✏️ Editar
          </button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="copyOrderTrackLink('${o.id}')" title="Copiar link público de seguimiento sin clave">
            🔗 Link seguimiento
          </button>
          ${waLink ? `
            <a class="btn btn-wa" href="${waLink}" target="_blank" rel="noopener">
              ${o.status === "terminado" ? "📲 Avisar pedido listo" : "WhatsApp"}
            </a>
          ` : ""}
          <button class="btn btn-danger ${isConfirming ? 'confirming' : ''}" onclick="deleteOrder('${o.id}')">
            ${isConfirming ? "Confirmar" : "Borrar"}
          </button>
        </div>
      </div>

      <div class="order-quick-edit" title="Edición rápida de cantidad, montos y entrega">
        <div class="qe-field">
          <label>Cant.</label>
          <input type="number" min="1" value="${Number(o.qty) || 1}"
            onchange="quickUpdateOrder('${o.id}', 'qty', this.value)" />
        </div>
        <div class="qe-field">
          <label>Precio u. ($)</label>
          <input type="number" min="0" value="${Number(o.unitPrice) || 0}"
            onchange="quickUpdateOrder('${o.id}', 'unitPrice', this.value)" />
        </div>
        <div class="qe-field">
          <label>Costo u. ($)</label>
          <input type="number" min="0" value="${Number(o.unitCost) || 0}"
            onchange="quickUpdateOrder('${o.id}', 'unitCost', this.value)" />
        </div>
        <div class="qe-field">
          <label>Seña ($)</label>
          <input type="number" min="0" value="${Number(o.deposit) || 0}"
            onchange="quickUpdateOrder('${o.id}', 'deposit', this.value)" />
        </div>
        <div class="qe-field">
          <label>Entrega</label>
          <input type="date" value="${escapeHtml(o.dueDate || '')}"
            onchange="quickUpdateOrder('${o.id}', 'dueDate', this.value)" />
        </div>
      </div>

      <div class="layer-progress" title="Avance de capas: ${pct}%">
        <div class="layer-fill ${o.status === 'entregado' ? 'done' : ''}" style="width: ${pct}%;"></div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div class="status-steps">
          <button class="step-btn ${o.status === 'pendiente' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'pendiente')">
            ${o.status === 'pendiente' ? '✓ ' : ''}Pendiente
          </button>
          <button class="step-btn ${o.status === 'proceso' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'proceso')">
            ${o.status === 'proceso' ? '✓ ' : ''}En proceso
          </button>
          <button class="step-btn ${o.status === 'terminado' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'terminado')">
            ${o.status === 'terminado' ? '✓ ' : ''}Terminado
          </button>
          <button class="step-btn entregado ${o.status === 'entregado' ? 'active' : ''}" onclick="changeOrderStatus('${o.id}', 'entregado')">
            ${o.status === 'entregado' ? '✓ ' : ''}Entregado
          </button>
        </div>
        ${o.generatedSaleId
          ? `<span style="font-size:0.76rem; color:var(--green);">✓ Sumado automáticamente a Ventas</span>`
          : (o.status === 'entregado'
              ? `<button class="btn btn-secondary btn-sm" onclick="createSaleFromOrder('${o.id}')">Volver a registrar en Ventas</button>`
              : "")
        }
      </div>
    </div>
  `;
}

function syncOrderToGeneratedSale(o) {
  if (!o || !o.generatedSaleId) return;
  const sale = state.sales.find(s => s.id === o.generatedSaleId);
  if (!sale) return;

  // Devolver stock anterior antes de aplicar la nueva cantidad/insumo
  if (sale.stockId && sale.stockDeducted) {
    adjustStockQty(sale.stockId, Number(sale.stockDeducted));
  }

  const qty = Math.max(1, Number(o.qty) || 1);
  const unitPrice = Math.max(0, Number(o.unitPrice) || 0);
  const unitCost = Math.max(0, Number(o.unitCost) || 0);
  const total = qty * unitPrice;
  const deposit = Math.min(total, Math.max(0, Number(o.deposit) || 0));
  const stockDeducted = o.stockId ? qty * (Number(o.stockPerUnit) || 1) : 0;

  let paymentMethod = o.paymentPreference || sale.paymentMethod || "pendiente";
  let depositPaid = 0;
  if (paymentMethod === "pendiente") {
    if (deposit >= total && total > 0) {
      paymentMethod = "transferencia";
    } else {
      depositPaid = deposit;
    }
  }

  sale.product = o.product;
  sale.qty = qty;
  sale.unitPrice = unitPrice;
  sale.unitCost = unitCost;
  sale.clientName = o.clientName;
  sale.clientPhone = o.clientPhone;
  sale.paymentMethod = paymentMethod;
  sale.depositPaid = depositPaid;
  sale.stockId = o.stockId || "";
  sale.stockDeducted = stockDeducted;

  if (o.stockId && stockDeducted > 0) {
    adjustStockQty(o.stockId, -stockDeducted);
  }
}

window.startEditOrder = function(id) {
  editingOrderId = id;
  queueAnim("edit-start");
  refreshAll();
};

window.cancelEditOrder = function() {
  editingOrderId = null;
  queueAnim("edit-start");
  refreshAll();
};

window.quickUpdateOrder = function(orderId, field, value) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o) return;
  if (field === "qty") {
    o.qty = Math.max(1, Number(value) || 1);
  } else if (field === "unitPrice" || field === "unitCost" || field === "deposit") {
    o[field] = Math.max(0, Number(value) || 0);
  } else if (field === "dueDate") {
    o.dueDate = value || "";
  } else {
    return;
  }
  if (o.generatedSaleId) {
    syncOrderToGeneratedSale(o);
  }
  queueAnim("item-updated", orderId);
  saveState();
};

window.setOrderFilter = function(f) {
  orderFilter = f;
  queueAnim("filter-change");
  refreshAll();
};

window.changeOrderStatus = function(orderId, newStatus) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o || o.status === newStatus) return;

  const prevStatus = o.status;
  o.status = newStatus;

  // Si pasa a Entregado -> crear venta automática y descontar stock
  if (newStatus === "entregado" && !o.generatedSaleId) {
    createSaleFromOrder(o.id, true);
  }
  // Si sale de Entregado a otro estado -> borrar la venta automática y devolver stock
  else if (prevStatus === "entregado" && newStatus !== "entregado" && o.generatedSaleId) {
    const sIdx = state.sales.findIndex(s => s.id === o.generatedSaleId);
    if (sIdx !== -1) {
      const sale = state.sales[sIdx];
      if (sale.stockId && sale.stockDeducted) {
        adjustStockQty(sale.stockId, Number(sale.stockDeducted));
      }
      state.sales.splice(sIdx, 1);
    }
    o.generatedSaleId = null;
  }

  queueAnim("item-updated", orderId, newStatus === "entregado" ? "celebrate" : "update");
  saveState();
};

window.createSaleFromOrder = function(orderId, skipSave = false) {
  const o = state.orders.find(x => x.id === orderId);
  if (!o) return;
  const qty = Number(o.qty) || 1;
  const total = qty * (Number(o.unitPrice) || 0);
  const deposit = Math.min(total, Number(o.deposit) || 0);
  const stockDeducted = o.stockId ? qty * (Number(o.stockPerUnit) || 1) : 0;

  let paymentMethod = o.paymentPreference || "pendiente";
  let depositPaid = 0;
  if (paymentMethod === "pendiente") {
    if (deposit >= total && total > 0) {
      paymentMethod = "transferencia";
    } else {
      depositPaid = deposit;
    }
  }

  const sale = {
    id: uid("vta"),
    date: todayISO(),
    product: o.product,
    qty,
    unitPrice: Number(o.unitPrice) || 0,
    unitCost: Number(o.unitCost) || 0,
    clientName: o.clientName,
    clientPhone: o.clientPhone,
    paymentMethod,
    cashPart: 0,
    depositPaid,
    depositMethod: "transferencia",
    stockId: o.stockId || "",
    stockDeducted
  };

  if (o.stockId && stockDeducted > 0) {
    adjustStockQty(o.stockId, -stockDeducted);
  }

  state.sales.push(sale);
  o.generatedSaleId = sale.id;
  if (!skipSave) {
    queueAnim("item-updated", orderId, "celebrate");
    saveState();
  }
};

window.deleteOrder = function(orderId) {
  if (confirmDeleteId !== orderId) {
    confirmDeleteId = orderId;
    queueAnim("confirm-delete");
    refreshAll();
    return;
  }
  if (editingOrderId === orderId) editingOrderId = null;
  state.orders = state.orders.filter(o => o.id !== orderId);
  confirmDeleteId = null;
  queueAnim("item-deleted");
  saveState();
};

