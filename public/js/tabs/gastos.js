// =========================================================================
// 4. PESTAÑA GASTOS E INVERSIÓN / RETIROS PERSONALES
// =========================================================================
function renderGastos(container) {
  const defaultDate = (selectedPeriod !== "todo" && selectedPeriod !== todayISO().slice(0, 7))
    ? `${selectedPeriod}-01`
    : todayISO();

  const filtered = state.expenses
    .filter(g => selectedPeriod === "todo" || (g.date || "").slice(0, 7) === selectedPeriod)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  container.innerHTML = `
    <section class="panel">
      <div class="panel-title">Cargar gasto, inversión o retiro personal</div>
      <form id="formExpense">
        <div class="form-grid">
          <div class="field">
            <label>Fecha</label>
            <input type="date" id="expDate" value="${defaultDate}" required />
          </div>
          <div class="field">
            <label>Categoría</label>
            <select id="expCategory">
              <option value="Filamento">Filamento (Inversión)</option>
              <option value="Insumos">Insumos: aluminio, pegamento, otros (Inversión)</option>
              <option value="Equipos y herramientas">Equipos y herramientas (Inversión)</option>
              <option value="Publicidad">Publicidad (Inversión)</option>
              <option value="Envíos">Envíos (Inversión)</option>
              <option value="Otros del negocio">Otros del negocio (Inversión)</option>
              <option value="Retiro personal">Retiro personal (Descuenta de tu Disponible)</option>
            </select>
          </div>
          <div class="field">
            <label>Detalle / Descripción</label>
            <input type="text" id="expDesc" placeholder="Ej: 50 vasos aluminio 600ml / Kiosco" required />
          </div>
          <div class="field">
            <label>Monto total ($)</label>
            <input type="number" id="expAmount" min="0" step="1" placeholder="0" required />
          </div>
          <div class="field">
            <label>Sumar compra al stock (opcional)</label>
            <select id="expStockId">
              <option value="">— No sumar al stock —</option>
              ${state.stock.map(st => `<option value="${st.id}">${escapeHtml(st.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field hidden" id="wrapExpStockQty">
            <label>Unidades compradas (+)</label>
            <input type="number" id="expStockQty" min="1" value="1" />
          </div>
          <div class="field">
            <button type="submit" class="btn btn-primary" style="width:100%; height:39px;">+ Guardar registro</button>
          </div>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-title">Movimientos registrados (${filtered.length})</div>
      ${filtered.length === 0
        ? `<p style="color: var(--text-muted); font-size:0.9rem;">No hay gastos ni retiros en este período.</p>`
        : `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Borrar</th>
                  <th>Fecha</th>
                  <th>Detalle</th>
                  <th>Categoría</th>
                  <th>Tipo</th>
                  <th class="num">Monto</th>
                </tr>
              </thead>
              <tbody>
                ${(() => {
                  let lastYM = null;
                  return filtered.map(g => {
                    const ym = (g.date || "").slice(0, 7);
                    let groupHeader = "";
                    if (selectedPeriod === "todo" && ym && ym !== lastYM) {
                      lastYM = ym;
                      const mSum = filtered
                        .filter(x => (x.date || "").slice(0, 7) === ym)
                        .reduce((acc, x) => acc + (Number(x.amount) || 0), 0);
                      groupHeader = `<tr style="background:rgba(96,165,250,0.12);"><td colspan="6" style="font-weight:700; color:var(--brand-light);">${formatMonthLabel(ym)} — Total: ${fmtMoney(mSum)}</td></tr>`;
                    }
                    const isPersonal = g.category === "Retiro personal";
                    const isConfirming = confirmDeleteId === g.id;
                    return groupHeader + `
                    <tr data-item-id="${g.id}">
                      <td>
                        <button class="btn btn-danger ${isConfirming ? 'confirming' : ''}" onclick="deleteExpense('${g.id}')">
                          ${isConfirming ? "Confirmar" : "Borrar"}
                        </button>
                      </td>
                      <td>${escapeHtml(g.date)}</td>
                      <td><b>${escapeHtml(g.description)}</b></td>
                      <td>${escapeHtml(g.category)}</td>
                      <td>
                        ${isPersonal
                          ? `<span class="badge badge-red">Retiro personal</span>`
                          : `<span class="badge badge-yellow">Inversión negocio</span>`
                        }
                      </td>
                      <td class="num"><b>${fmtMoney(g.amount)}</b></td>
                    </tr>
                  `;
                  }).join("");
                })()}
              </tbody>
            </table>
          </div>
        `
      }
    </section>
  `;

  document.getElementById("expStockId").addEventListener("change", (e) => {
    const wrap = document.getElementById("wrapExpStockQty");
    const hasStock = Boolean(e.target.value);
    wrap.classList.toggle("hidden", !hasStock);
    if (hasStock) animateEl(wrap, "fadeInDown", "animate__faster");
  });

  document.getElementById("formExpense").addEventListener("submit", (e) => {
    e.preventDefault();
    const stockId = document.getElementById("expStockId").value;
    const stockAdded = stockId ? Math.max(1, Number(document.getElementById("expStockQty").value) || 1) : 0;

    if (stockId && stockAdded > 0) {
      adjustStockQty(stockId, stockAdded);
    }

    const newExpId = uid("gas");
    state.expenses.push({
      id: newExpId,
      date: document.getElementById("expDate").value,
      category: document.getElementById("expCategory").value,
      description: document.getElementById("expDesc").value.trim(),
      amount: Number(document.getElementById("expAmount").value) || 0,
      stockId,
      stockAdded
    });
    queueAnim("item-added", newExpId);
    saveState();
  });
}

window.deleteExpense = function(expId) {
  if (confirmDeleteId !== expId) {
    confirmDeleteId = expId;
    queueAnim("confirm-delete");
    refreshAll();
    return;
  }
  const idx = state.expenses.findIndex(g => g.id === expId);
  if (idx !== -1) {
    const g = state.expenses[idx];
    if (g.stockId && g.stockAdded) {
      adjustStockQty(g.stockId, -Number(g.stockAdded));
    }
    state.expenses.splice(idx, 1);
  }
  confirmDeleteId = null;
  queueAnim("item-deleted");
  saveState();
};

