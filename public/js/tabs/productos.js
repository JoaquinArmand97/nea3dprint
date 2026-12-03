// =========================================================================
// 6. PESTAÑA PRODUCTOS (CATÁLOGO CON INSUMOS SEPARADOS)
// =========================================================================
function renderProductos(container) {
  const editing = editingProductId ? state.products.find(p => p.id === editingProductId) : null;

  container.innerHTML = `
    <section class="panel">
      <div class="panel-title">${editing ? "Editar producto" : "Agregar producto frecuente"}</div>
      <form id="formProduct">
        <div class="form-grid">
          <div class="field">
            <label>Nombre del producto</label>
            <input type="text" id="prdName" value="${editing ? escapeHtml(editing.name) : ''}" placeholder="Ej: Mate personalizado" required />
          </div>
          <div class="field">
            <label>Precio de venta ($)</label>
            <input type="number" id="prdPrice" min="0" value="${editing ? editing.price : ''}" placeholder="0" required />
          </div>
          <div class="field">
            <label>Costo ($)</label>
            <input type="number" id="prdCost" min="0" value="${editing ? editing.cost : ''}" placeholder="0" required />
          </div>
          <div class="field">
            <label>Insumo que descuenta al vender</label>
            <select id="prdStockId">
              <option value="">— Ninguno —</option>
              ${state.stock.map(st => `<option value="${st.id}" ${editing && editing.stockId === st.id ? 'selected' : ''}>${escapeHtml(st.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Unidades de insumo que consume</label>
            <input type="number" id="prdStockMult" min="1" value="${editing ? (editing.stockPerUnit || 1) : 1}" />
          </div>
          <div class="field" style="display:flex; flex-direction:row; gap:8px;">
            <button type="submit" class="btn btn-primary" style="flex:1; height:39px;">
              ${editing ? "Guardar" : "+ Agregar"}
            </button>
            ${editing ? `<button type="button" class="btn btn-secondary" onclick="cancelEditProduct()">Cancelar</button>` : ""}
          </div>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-title">Catálogo de productos (${state.products.length})</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th class="num">Precio venta</th>
              <th class="num">Costo</th>
              <th class="num">Ganancia c/u</th>
              <th>Insumo vinculado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${state.products.map(p => {
              const margin = (Number(p.price) || 0) - (Number(p.cost) || 0);
              const pct = p.price > 0 ? Math.round((margin / p.price) * 100) : 0;
              const stItem = state.stock.find(s => s.id === p.stockId);
              const isConfirming = confirmDeleteId === p.id;
              return `
                <tr data-item-id="${p.id}">
                  <td><b>${escapeHtml(p.name)}</b></td>
                  <td class="num">${fmtMoney(p.price)}</td>
                  <td class="num" style="color:var(--text-muted);">${fmtMoney(p.cost)}</td>
                  <td class="num" style="color:var(--green);"><b>${fmtMoney(margin)}</b> (${pct}%)</td>
                  <td>${stItem ? `${escapeHtml(stItem.name)} (x${p.stockPerUnit || 1})` : `<span style="color:var(--text-muted);">—</span>`}</td>
                  <td style="display:flex; gap:6px;">
                    <button class="btn btn-secondary btn-sm" onclick="startEditProduct('${p.id}')">Editar</button>
                    <button class="btn btn-danger btn-sm ${isConfirming ? 'confirming' : ''}" onclick="deleteProduct('${p.id}')">
                      ${isConfirming ? "Confirmar" : "Borrar"}
                    </button>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;

  document.getElementById("formProduct").addEventListener("submit", (e) => {
    e.preventDefault();
    const data = {
      name: document.getElementById("prdName").value.trim(),
      price: Number(document.getElementById("prdPrice").value) || 0,
      cost: Number(document.getElementById("prdCost").value) || 0,
      stockId: document.getElementById("prdStockId").value,
      stockPerUnit: Math.max(1, Number(document.getElementById("prdStockMult").value) || 1)
    };
    if (editingProductId) {
      const editedId = editingProductId;
      const p = state.products.find(x => x.id === editingProductId);
      if (p) Object.assign(p, data);
      editingProductId = null;
      queueAnim("item-updated", editedId);
    } else {
      const newPrdId = uid("prd");
      state.products.push({ id: newPrdId, ...data });
      queueAnim("item-added", newPrdId);
    }
    saveState();
  });
}

window.startEditProduct = function(id) { editingProductId = id; queueAnim("edit-start"); refreshAll(); };
window.cancelEditProduct = function() { editingProductId = null; queueAnim("edit-start"); refreshAll(); };
window.deleteProduct = function(id) {
  if (confirmDeleteId !== id) { confirmDeleteId = id; queueAnim("confirm-delete"); refreshAll(); return; }
  state.products = state.products.filter(p => p.id !== id);
  confirmDeleteId = null;
  queueAnim("item-deleted");
  saveState();
};

