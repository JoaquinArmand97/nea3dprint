// =========================================================================
// 7. PESTAÑA STOCK (SEPARADO POR TAMAÑO Y COSTO)
// =========================================================================
function renderStock(container) {
  container.innerHTML = `
    <section class="panel">
      <div class="panel-title">Agregar nuevo insumo al control de stock</div>
      <form id="formStock">
        <div class="form-grid">
          <div class="field">
            <label>Nombre del insumo</label>
            <input type="text" id="stkName" placeholder="Ej: Polímero mate / Caja regalo" required />
          </div>
          <div class="field">
            <label>Cantidad actual</label>
            <input type="number" id="stkQty" value="0" required />
          </div>
          <div class="field">
            <label>Alerta de stock mínimo</label>
            <input type="number" id="stkMin" min="0" value="5" required />
          </div>
          <div class="field">
            <label>Costo unitario ref. ($)</label>
            <input type="number" id="stkCost" min="0" value="0" />
          </div>
          <div class="field">
            <button type="submit" class="btn btn-primary" style="width:100%; height:39px;">+ Agregar insumo</button>
          </div>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-title">Control de stock de aluminios, pegamentos y otros insumos</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Insumo</th>
              <th class="num">Costo ref.</th>
              <th class="num">Stock actual</th>
              <th class="num">Mínimo</th>
              <th>Ajuste rápido</th>
              <th>Borrar</th>
            </tr>
          </thead>
          <tbody>
            ${state.stock.map(st => {
              const isLow = Number(st.qty) <= Number(st.min);
              const isConfirming = confirmDeleteId === st.id;
              return `
                <tr data-item-id="${st.id}" class="${isLow ? 'row-low-stock' : ''}">
                  <td>
                    <b>${escapeHtml(st.name)}</b>
                    ${isLow ? `<span class="badge badge-red" style="margin-left:6px;">Stock bajo</span>` : ""}
                  </td>
                  <td class="num">
                    <input type="number" value="${st.unitCost || 0}" style="width:95px; text-align:right; padding:5px 7px;"
                      onchange="updateStockField('${st.id}', 'unitCost', this.value)" />
                  </td>
                  <td class="num">
                    <input type="number" value="${st.qty}" style="width:82px; text-align:right; font-weight:700; padding:5px 7px;"
                      onchange="updateStockField('${st.id}', 'qty', this.value)" />
                  </td>
                  <td class="num">
                    <input type="number" value="${st.min}" style="width:75px; text-align:right; padding:5px 7px;"
                      onchange="updateStockField('${st.id}', 'min', this.value)" />
                  </td>
                  <td style="display:flex; gap:6px;">
                    <button class="btn btn-secondary btn-sm" onclick="quickStock('${st.id}', -1)">−1</button>
                    <button class="btn btn-secondary btn-sm" onclick="quickStock('${st.id}', 1)">+1</button>
                    <button class="btn btn-secondary btn-sm" onclick="quickStock('${st.id}', 10)">+10</button>
                  </td>
                  <td>
                    <button class="btn btn-danger btn-sm ${isConfirming ? 'confirming' : ''}" onclick="deleteStockItem('${st.id}')">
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

  document.getElementById("formStock").addEventListener("submit", (e) => {
    e.preventDefault();
    const newStkId = uid("stk");
    state.stock.push({
      id: newStkId,
      name: document.getElementById("stkName").value.trim(),
      qty: Number(document.getElementById("stkQty").value) || 0,
      min: Number(document.getElementById("stkMin").value) || 0,
      unitCost: Number(document.getElementById("stkCost").value) || 0
    });
    queueAnim("item-added", newStkId);
    saveState();
  });
}

window.quickStock = function(id, delta) {
  adjustStockQty(id, delta);
  const item = state.stock.find(s => s.id === id);
  const isLow = item && Number(item.qty) <= Number(item.min);
  queueAnim("item-updated", id, isLow ? "warn" : "update");
  saveState();
};
window.updateStockField = function(id, field, val) {
  const item = state.stock.find(s => s.id === id);
  if (!item) return;
  item[field] = Number(val) || 0;
  const isLow = Number(item.qty) <= Number(item.min);
  queueAnim("item-updated", id, isLow ? "warn" : "update");
  saveState();
};
window.deleteStockItem = function(id) {
  if (confirmDeleteId !== id) { confirmDeleteId = id; queueAnim("confirm-delete"); refreshAll(); return; }
  state.stock = state.stock.filter(s => s.id !== id);
  confirmDeleteId = null;
  queueAnim("item-deleted");
  saveState();
};

