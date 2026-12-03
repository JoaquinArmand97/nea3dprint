// =========================================================================
// 5. PESTAÑA CLIENTES (CON HISTORIAL Y BOTÓN WHATSAPP DIRECTO)
// =========================================================================
function renderClientes(container) {
  // Enriquecer cada cliente con sus compras reales
  const enriched = state.clients.map(c => {
    const cSales = state.sales.filter(
      s => (s.clientName || "").trim().toLowerCase() === c.name.trim().toLowerCase()
    );
    let totalSpent = 0;
    let totalPending = 0;
    let lastDate = "";
    cSales.forEach(s => {
      const fin = getSaleFinancials(s);
      totalSpent += fin.totalSale;
      totalPending += fin.pending;
      if (s.date && s.date > lastDate) lastDate = s.date;
    });

    let daysSince = null;
    if (lastDate) {
      const diffMs = new Date(todayISO()) - new Date(lastDate);
      daysSince = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    }

    return {
      ...c,
      purchasesCount: cSales.length,
      totalSpent,
      totalPending,
      lastDate,
      daysSince
    };
  }).sort((a, b) => b.totalSpent - a.totalSpent);

  const editing = editingClientId ? state.clients.find(c => c.id === editingClientId) : null;

  container.innerHTML = `
    <section class="panel">
      <div class="panel-title">${editing ? "Editar cliente" : "Agregar cliente a la base"}</div>
      <form id="formClient">
        <div class="form-grid">
          <div class="field">
            <label>Nombre y apellido / Empresa</label>
            <input type="text" id="cliName" value="${editing ? escapeHtml(editing.name) : ''}" placeholder="Ej: Juan Pérez" required />
          </div>
          <div class="field">
            <label>Teléfono WhatsApp</label>
            <input type="tel" id="cliPhone" value="${editing ? escapeHtml(editing.phone) : ''}" placeholder="Ej: 3794262812" />
          </div>
          <div class="field" style="display:flex; flex-direction:row; gap:8px;">
            <button type="submit" class="btn btn-primary" style="flex:1; height:39px;">
              ${editing ? "Guardar cambios" : "+ Guardar cliente"}
            </button>
            ${editing ? `<button type="button" class="btn btn-secondary" onclick="cancelEditClient()">Cancelar</button>` : ""}
          </div>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-title">
        <span>Base de datos de clientes (${enriched.length})</span>
        <input type="search" id="searchClients" placeholder="Buscar por nombre o teléfono..." style="max-width: 260px;" />
      </div>

      ${enriched.length === 0
        ? `<p style="color: var(--text-muted); font-size:0.9rem;">Todavía no hay clientes. Se guardan solos al cargar una venta o pedido con nombre, o desde el formulario de arriba.</p>`
        : `
          <div class="table-wrap">
            <table id="clientsTable">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Teléfono</th>
                  <th class="num">Compras</th>
                  <th class="num">Total gastado</th>
                  <th>Última compra</th>
                  <th>Contacto WhatsApp y acciones</th>
                </tr>
              </thead>
              <tbody>
                ${enriched.map(c => {
                  const waHello = buildWaLink(
                    c.phone,
                    `¡Hola ${c.name}! 👋 ¿Cómo estás? Te escribimos de NEA3DPRINT para contarte nuestras novedades en impresión 3D.`
                  );
                  const waDebt = c.totalPending > 0
                    ? buildWaLink(c.phone, `¡Hola ${c.name}! 🙌 Te escribimos de NEA3DPRINT para recordarte el saldo pendiente de ${fmtMoney(c.totalPending)}. ¡Gracias!`)
                    : null;
                  const isConfirming = confirmDeleteId === c.id;

                  return `
                    <tr data-item-id="${c.id}" data-search="${escapeHtml((c.name + ' ' + (c.phone || '')).toLowerCase())}">
                      <td>
                        <b>${escapeHtml(c.name)}</b>
                        ${c.totalPending > 0 ? `<span class="badge badge-red" style="margin-left:6px;">Debe ${fmtMoney(c.totalPending)}</span>` : ""}
                      </td>
                      <td>${escapeHtml(c.phone || "Sin número")}</td>
                      <td class="num">${c.purchasesCount}</td>
                      <td class="num"><b>${fmtMoney(c.totalSpent)}</b></td>
                      <td>
                        ${c.lastDate
                          ? `${c.lastDate} <span style="color:var(--text-muted); font-size:0.76rem;">(hace ${c.daysSince} d)</span>`
                          : `<span style="color:var(--text-muted);">—</span>`
                        }
                      </td>
                      <td style="display:flex; gap:6px; flex-wrap:wrap;">
                        ${waHello
                          ? `<a class="btn btn-wa" href="${waHello}" target="_blank" rel="noopener">💬 WhatsApp</a>`
                          : `<span style="font-size:0.76rem; color:var(--text-muted);">Cargá tel. para WA</span>`
                        }
                        ${waDebt ? `<a class="btn btn-danger" href="${waDebt}" target="_blank" rel="noopener">Cobrar WA</a>` : ""}
                        <button class="btn btn-secondary btn-sm" onclick="startEditClient('${c.id}')">Editar</button>
                        <button class="btn btn-danger btn-sm ${isConfirming ? 'confirming' : ''}" onclick="deleteClient('${c.id}')">
                          ${isConfirming ? "Confirmar" : "Borrar"}
                        </button>
                      </td>
                    </tr>
                  `;
                  }).join("")}
              </tbody>
            </table>
          </div>
        `
      }
    </section>
  `;

  document.getElementById("formClient").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("cliName").value.trim();
    const phone = document.getElementById("cliPhone").value.trim();
    if (editingClientId) {
      const editedId = editingClientId;
      const c = state.clients.find(x => x.id === editingClientId);
      if (c) {
        const oldName = c.name;
        c.name = name;
        c.phone = phone;
        // Actualizar nombre en ventas/pedidos asociados
        state.sales.forEach(s => {
          if ((s.clientName || "").toLowerCase() === oldName.toLowerCase()) {
            s.clientName = name;
            s.clientPhone = phone;
          }
        });
      }
      editingClientId = null;
      queueAnim("item-updated", editedId);
    } else {
      upsertClientFromOperation(name, phone);
      const created = state.clients.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (created) queueAnim("item-added", created.id);
    }
    saveState();
  });

  const searchInput = document.getElementById("searchClients");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll("#clientsTable tbody tr").forEach(tr => {
        const match = tr.dataset.search.includes(q);
        const wasHidden = tr.style.display === "none";
        tr.style.display = match ? "" : "none";
        if (match && wasHidden) animateEl(tr, "fadeIn", "animate__faster");
      });
    });
  }
}

window.startEditClient = function(id) {
  editingClientId = id;
  queueAnim("edit-start");
  refreshAll();
};
window.cancelEditClient = function() {
  editingClientId = null;
  queueAnim("edit-start");
  refreshAll();
};
window.deleteClient = function(id) {
  if (confirmDeleteId !== id) {
    confirmDeleteId = id;
    queueAnim("confirm-delete");
    refreshAll();
    return;
  }
  state.clients = state.clients.filter(c => c.id !== id);
  confirmDeleteId = null;
  queueAnim("item-deleted");
  saveState();
};

