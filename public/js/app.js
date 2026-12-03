// =========================================================================
// RENDER GENERAL Y NAVEGACIÓN
// =========================================================================
function refreshDatalists() {
  document.getElementById("dlProducts").innerHTML = state.products
    .map(p => `<option value="${escapeHtml(p.name)}">${fmtMoney(p.price)}</option>`)
    .join("");

  document.getElementById("dlClients").innerHTML = state.clients
    .map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.phone || "")}</option>`)
    .join("");
}

function refreshPeriodSelector(months) {
  const sel = document.getElementById("periodSelect");
  const sortedDesc = [...months].reverse();
  if (selectedPeriod !== "todo" && !months.includes(selectedPeriod)) {
    selectedPeriod = sortedDesc[0] || todayISO().slice(0, 7);
  }

  sel.innerHTML = [
    `<option value="todo" ${selectedPeriod === "todo" ? "selected" : ""}>Todo</option>`,
    ...sortedDesc.map(ym => `<option value="${ym}" ${selectedPeriod === ym ? "selected" : ""}>${ym}</option>`)
  ].join("");

  document.getElementById("periodCaption").textContent = `Mostrando: ${formatMonthLabel(selectedPeriod)}`;
}

document.getElementById("periodSelect").addEventListener("change", (e) => {
  selectedPeriod = e.target.value;
  confirmDeleteId = null;
  queueAnim("period-change");
  refreshAll();
});

document.getElementById("tabsNav").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab-btn");
  if (!btn) return;
  activeTab = btn.dataset.tab;
  confirmDeleteId = null;
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b === btn));
  animateEl(btn, "rubberBand", "animate__faster");
  queueAnim("tab-change");
  refreshAll();
});

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function refreshBadges() {
  const activeOrders = state.orders.filter(o => o.status !== "entregado").length;
  const bPed = document.getElementById("badgePedidos");
  if (activeOrders > 0) {
    const changed = uiAnim.lastPedidosCount !== null && uiAnim.lastPedidosCount !== activeOrders;
    bPed.textContent = activeOrders;
    bPed.classList.remove("hidden");
    if (changed) animateEl(bPed, "bounceIn", "animate__faster");
  } else {
    bPed.classList.add("hidden");
  }
  uiAnim.lastPedidosCount = activeOrders;

  const lowStockCount = state.stock.filter(s => Number(s.qty) <= Number(s.min)).length;
  const bStk = document.getElementById("badgeStock");
  if (lowStockCount > 0) {
    const changed = uiAnim.lastStockLowCount !== null && uiAnim.lastStockLowCount !== lowStockCount;
    bStk.textContent = lowStockCount;
    bStk.classList.remove("hidden");
    if (changed) animateEl(bStk, "heartBeat", "animate__faster");
  } else {
    bStk.classList.add("hidden");
  }
  uiAnim.lastStockLowCount = lowStockCount;
}

function refreshAll() {
  const timeline = computeTimelineMetrics();
  refreshPeriodSelector(timeline.months);
  refreshDatalists();
  refreshBadges();

  const container = document.getElementById("tabContent");
  if (activeTab === "resumen") renderResumen(container, timeline);
  else if (activeTab === "ventas") renderVentas(container, timeline);
  else if (activeTab === "pedidos") renderPedidos(container);
  else if (activeTab === "gastos") renderGastos(container, timeline);
  else if (activeTab === "clientes") renderClientes(container);
  else if (activeTab === "productos") renderProductos(container);
  else if (activeTab === "stock") renderStock(container);
  else if (activeTab === "procesos") renderProcesos(container);

  applyPostRenderAnimations(container);
}

