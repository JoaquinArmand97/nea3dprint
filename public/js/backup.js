// =========================================================================
// RESPALDOS Y CARGA RÁPIDA DE OCTUBRE 2026
// =========================================================================
function normalizeImportedState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== "object") return base;
  return {
    version: 2,
    settings: { ...base.settings, ...(raw.settings || {}) },
    stock: Array.isArray(raw.stock) && raw.stock.length ? raw.stock : base.stock,
    products: Array.isArray(raw.products) && raw.products.length ? raw.products : base.products,
    clients: Array.isArray(raw.clients) ? raw.clients : [],
    sales: Array.isArray(raw.sales) ? raw.sales : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    orders: Array.isArray(raw.orders) ? raw.orders : []
  };
}

window.exportBackupCopy = async function() {
  const text = JSON.stringify(state);
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copia de seguridad copiada al portapapeles ✓");
  } catch {
    document.getElementById("importJsonArea").value = text;
    showToast("Copiá el texto que apareció en el recuadro");
  }
};

window.downloadBackupFile = function() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `nea3dprint-respaldo-${todayISO()}.json`;
  a.click();
};

window.importBackupFromText = function() {
  const area = document.getElementById("importJsonArea");
  const txt = area.value.trim();
  if (!txt) {
    animateEl(area, "headShake", "animate__faster");
    showToast("Pegá primero el texto JSON de tu respaldo");
    return;
  }
  try {
    const parsed = JSON.parse(txt);
    state = normalizeImportedState(parsed);
    queueAnim("data-sync");
    saveState();
    showToast("Copia de seguridad restaurada ✓");
  } catch {
    animateEl(area, "shakeX", "animate__faster");
    showToast("El formato JSON pegado no es válido");
  }
};

// Carga en 1 clic los cierres exactos de Octubre 2026 de tu planilla ($669.310 disponible)
window.loadOctubreSeed = function() {
  const alreadyHasOct = state.sales.some(s => s.id === "seed_oct2026");
  if (alreadyHasOct) {
    showToast("El cierre de Octubre 2026 ya está cargado");
    return;
  }
  state.sales.push({
    id: "seed_oct2026",
    date: "2026-10-31",
    product: "Cierre consolidado Octubre 2026 (39 ventas)",
    qty: 1,
    unitPrice: 1780800,
    unitCost: 776490,
    clientName: "",
    clientPhone: "",
    paymentMethod: "efectivo",
    cashPart: 0,
    depositPaid: 0,
    stockId: "",
    stockDeducted: 0
  });
  state.expenses.push(
    {
      id: "seed_inv_oct2026",
      date: "2026-10-31",
      category: "Insumos",
      description: "Inversión consolidada Octubre 2026 (impresora, 200 vasos, filamento)",
      amount: 1609900
    },
    {
      id: "seed_ret_oct2026",
      date: "2026-10-31",
      category: "Retiro personal",
      description: "Retiros personales consolidados Octubre 2026",
      amount: 335000
    }
  );
  queueAnim("data-sync");
  saveState();
  showToast("Octubre 2026 cargado ($669.310 pasan a Noviembre) ✓");
};

