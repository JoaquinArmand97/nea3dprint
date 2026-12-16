// =========================================================================
// CÁLCULOS CONTABLES Y ARRASTRE MENSUAL AUTOMÁTICO
// =========================================================================
function getAllKnownMonths() {
  const set = new Set();
  const currentYM = todayISO().slice(0, 7);
  set.add(currentYM);
  // Incluir mes anterior por comodidad
  const [cy, cm] = currentYM.split("-").map(Number);
  const prevDate = new Date(cy, cm - 2, 1);
  set.add(`${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`);

  state.sales.forEach(s => { if (s.date) set.add(s.date.slice(0, 7)); });
  state.expenses.forEach(g => { if (g.date) set.add(g.date.slice(0, 7)); });
  state.orders.forEach(o => { if (o.createdAt) set.add(o.createdAt.slice(0, 7)); });

  return Array.from(set).sort(); // Ascendente YYYY-MM
}

// Calcula cómo impacta cada venta según su método de pago
function getSaleFinancials(sale) {
  const qty = Number(sale.qty) || 1;
  const unitPrice = Number(sale.unitPrice) || 0;
  const unitCost = Number(sale.unitCost) || 0;
  const totalSale = qty * unitPrice;
  const totalCost = qty * unitCost;

  let paidCash = 0;
  let paidTransfer = 0;
  let pending = 0;

  if (sale.paymentMethod === "efectivo") {
    paidCash = totalSale;
  } else if (sale.paymentMethod === "transferencia") {
    paidTransfer = totalSale;
  } else if (sale.paymentMethod === "mixto") {
    paidCash = Math.min(totalSale, Math.max(0, Number(sale.cashPart) || 0));
    paidTransfer = Math.max(0, totalSale - paidCash);
  } else if (sale.paymentMethod === "pendiente") {
    const depositPaid = Math.min(totalSale, Math.max(0, Number(sale.depositPaid) || 0));
    if (sale.depositMethod === "transferencia") paidTransfer = depositPaid;
    else paidCash = depositPaid;
    pending = Math.max(0, totalSale - depositPaid);
  } else {
    // Ventas históricas sin método específico cuentan como cobradas
    paidCash = totalSale;
  }

  const collected = paidCash + paidTransfer;
  // La ganancia se calcula sobre lo efectivamente cobrado (proporcional si hubo seña parcial)
  const collectedRatio = totalSale > 0 ? (collected / totalSale) : 0;
  const realizedProfit = collected - (totalCost * collectedRatio);

  return {
    totalSale,
    totalCost,
    paidCash,
    paidTransfer,
    collected,
    pending,
    realizedProfit
  };
}

function computeTimelineMetrics() {
  const months = getAllKnownMonths();
  const reservePct = Math.max(0, Math.min(100, Number(state.settings.reservePct) || 0));
  const byMonth = {};
  let runningAvailable = 0;

  for (const ym of months) {
    const mSales = state.sales.filter(s => (s.date || "").slice(0, 7) === ym);
    const mExpenses = state.expenses.filter(g => (g.date || "").slice(0, 7) === ym);

    let vendido = 0;
    let cobrado = 0;
    let efectivo = 0;
    let transferencia = 0;
    let porCobrar = 0;
    let ganancia = 0;

    for (const s of mSales) {
      const f = getSaleFinancials(s);
      vendido += f.totalSale;
      cobrado += f.collected;
      efectivo += f.paidCash;
      transferencia += f.paidTransfer;
      porCobrar += f.pending;
      ganancia += f.realizedProfit;
    }

    let inversion = 0;
    let retiros = 0;
    for (const g of mExpenses) {
      const amt = Number(g.amount) || 0;
      if (g.category === "Retiro personal") {
        retiros += amt;
      } else {
        inversion += amt;
      }
    }

    const reserva = ganancia * (reservePct / 100);
    const vieneMesAnterior = runningAvailable;
    const disponibleMes = vieneMesAnterior + ganancia - reserva - retiros;
    runningAvailable = disponibleMes;

    byMonth[ym] = {
      ym,
      vendido,
      cobrado,
      efectivo,
      transferencia,
      porCobrar,
      inversion,
      ganancia,
      reserva,
      retiros,
      vieneMesAnterior,
      disponible: disponibleMes,
      hasActivity: mSales.length > 0 || mExpenses.length > 0
    };
  }

  // Totales para "Todo"
  const total = {
    ym: "todo",
    vendido: 0,
    cobrado: 0,
    efectivo: 0,
    transferencia: 0,
    porCobrar: 0,
    inversion: 0,
    ganancia: 0,
    reserva: 0,
    retiros: 0,
    vieneMesAnterior: 0,
    disponible: runningAvailable
  };
  for (const ym of months) {
    const m = byMonth[ym];
    total.vendido += m.vendido;
    total.cobrado += m.cobrado;
    total.efectivo += m.efectivo;
    total.transferencia += m.transferencia;
    total.porCobrar += m.porCobrar;
    total.inversion += m.inversion;
    total.ganancia += m.ganancia;
    total.reserva += m.reserva;
    total.retiros += m.retiros;
  }

  return { months, byMonth, total };
}

// =========================================================================
// CLIENTES Y STOCK AUTOMÁTICOS
// =========================================================================
function upsertClientFromOperation(name, phone) {
  const cleanName = (name || "").trim();
  const cleanPhone = (phone || "").trim();
  if (!cleanName) return;

  const existing = state.clients.find(
    c => c.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (existing) {
    if (cleanPhone && !existing.phone) existing.phone = cleanPhone;
  } else {
    state.clients.push({
      id: uid("cli"),
      name: cleanName,
      phone: cleanPhone,
      createdAt: todayISO()
    });
  }
}

function adjustStockQty(stockId, delta) {
  if (!stockId || !delta) return;
  const item = state.stock.find(s => s.id === stockId);
  if (item) {
    item.qty = Number(item.qty || 0) + Number(delta);
  }
}

function findClientPhone(name) {
  if (!name) return "";
  const c = state.clients.find(cl => cl.name.toLowerCase() === name.trim().toLowerCase());
  return c ? (c.phone || "") : "";
}

// =========================================================================
// HELPERS COMPATIBLES PARA PEDIDOS MULTI-PRODUCTO Y STOCK
// =========================================================================
function getOrderItems(o) {
  if (!o) return [];
  if (Array.isArray(o.items) && o.items.length > 0) {
    return o.items.map(it => ({
      product: String(it.product || "").trim(),
      qty: Math.max(1, Number(it.qty) || 1),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      unitCost: Math.max(0, Number(it.unitCost) || 0),
      stockId: it.stockId || "",
      stockPerUnit: Math.max(1, Number(it.stockPerUnit) || 1)
    }));
  }
  return [{
    product: String(o.product || "").trim(),
    qty: Math.max(1, Number(o.qty) || 1),
    unitPrice: Math.max(0, Number(o.unitPrice) || 0),
    unitCost: Math.max(0, Number(o.unitCost) || 0),
    stockId: o.stockId || "",
    stockPerUnit: Math.max(1, Number(o.stockPerUnit) || 1)
  }];
}

function formatOrderItemsSummary(items) {
  return (items || [])
    .filter(it => it && it.product)
    .map(it => `${it.qty}x ${it.product}`)
    .join(" + ");
}

function getOrderTotals(o) {
  const items = getOrderItems(o);
  let total = 0;
  let cost = 0;
  let totalUnits = 0;
  for (const it of items) {
    total += it.qty * it.unitPrice;
    cost += it.qty * it.unitCost;
    totalUnits += it.qty;
  }
  return {
    items,
    isMulti: items.length > 1,
    total,
    cost,
    totalUnits,
    summaryText: formatOrderItemsSummary(items) || String((o && o.product) || "")
  };
}

function getOrderStockDeductions(o) {
  const map = new Map();
  for (const it of getOrderItems(o)) {
    if (!it.stockId) continue;
    const amount = it.qty * it.stockPerUnit;
    if (amount > 0) {
      map.set(it.stockId, (map.get(it.stockId) || 0) + amount);
    }
  }
  return Array.from(map.entries()).map(([stockId, qty]) => ({ stockId, qty }));
}

function applySaleStockDeductions(sale, direction = -1) {
  if (!sale) return;
  if (Array.isArray(sale.stockDeductions) && sale.stockDeductions.length > 0) {
    for (const d of sale.stockDeductions) {
      if (d && d.stockId && d.qty) {
        adjustStockQty(d.stockId, direction * Number(d.qty));
      }
    }
    return;
  }
  if (sale.stockId && sale.stockDeducted) {
    adjustStockQty(sale.stockId, direction * Number(sale.stockDeducted));
  }
}

