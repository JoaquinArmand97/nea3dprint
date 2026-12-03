// =========================================================================
// UTILIDADES DE FORMATO Y WHATSAPP
// =========================================================================
function uid(prefix = "id") {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function fmtMoney(n) {
  const val = Math.round(Number(n) || 0);
  const sign = val < 0 ? "−$ " : "$ ";
  return sign + Math.abs(val).toLocaleString("es-AR");
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];
const MONTH_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function formatMonthLabel(ym) {
  if (ym === "todo") return "Todo el historial";
  const [y, m] = ym.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

function formatShortMonth(ym) {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTH_SHORT[m - 1]} ${String(y).slice(2)}`;
}

function todayISO() {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

function normalizeWaPhone(raw) {
  if (!raw) return "";
  let digits = String(raw).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  // Si es celular argentino de 10 dígitos (ej: 3794262812), agregar 549
  if (digits.length === 10 && !digits.startsWith("54")) {
    digits = "549" + digits;
  } else if (digits.startsWith("54") && !digits.startsWith("549") && digits.length === 12) {
    digits = "549" + digits.slice(2);
  }
  return digits;
}

function buildWaLink(phone, message) {
  const clean = normalizeWaPhone(phone);
  if (!clean) return null;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

// =========================================================================
// MOTOR DE ANIMACIONES (ANIMATE.CSS — SIN AFECTAR LA LÓGICA)
// =========================================================================
const uiAnim = {
  reason: "app-enter",
  targetId: null,
  targetType: null,
  lastSyncStatus: null,
  lastPedidosCount: null,
  lastStockLowCount: null
};

function queueAnim(reason, targetId = null, targetType = null) {
  uiAnim.reason = reason;
  uiAnim.targetId = targetId;
  uiAnim.targetType = targetType;
}

function animateEl(el, animationName, speedClass = "animate__faster") {
  if (!el || !animationName) return;
  const toRemove = Array.from(el.classList).filter(c => c.startsWith("animate__"));
  if (toRemove.length) el.classList.remove(...toRemove);
  void el.offsetWidth;
  const classes = ["animate__animated", `animate__${animationName}`];
  if (speedClass) classes.push(speedClass);
  el.classList.add(...classes);
  el.addEventListener("animationend", () => {
    el.classList.remove(...classes);
  }, { once: true });
}

function animateStagger(nodeList, animationName, stepMs = 30, maxDelayMs = 240, maxCount = 24) {
  let i = 0;
  nodeList.forEach(el => {
    if (i >= maxCount) return;
    if (el.style && el.style.display === "none") return;
    const delay = Math.min(i * stepMs, maxDelayMs);
    el.style.animationDelay = `${delay}ms`;
    animateEl(el, animationName, "animate__faster");
    el.addEventListener("animationend", () => { el.style.animationDelay = ""; }, { once: true });
    i++;
  });
}

function applyPostRenderAnimations(container) {
  if (!container) return;
  const { reason, targetId, targetType } = uiAnim;

  if (reason === "tab-change" || reason === "app-enter") {
    animateEl(document.getElementById("periodCaption"), "fadeInLeft", "animate__faster");

    container.querySelectorAll(".kpi-card").forEach((card, idx) => {
      const anim = card.classList.contains("highlight") ? "zoomIn" : "bounceInUp";
      card.style.animationDelay = `${Math.min(idx * 35, 240)}ms`;
      animateEl(card, anim, "animate__faster");
      card.addEventListener("animationend", () => { card.style.animationDelay = ""; }, { once: true });
    });

    animateStagger(container.querySelectorAll("section.panel"), "fadeInUp", 55, 220, 12);
    animateStagger(container.querySelectorAll(".order-card, .client-process-card"), "fadeInUp", 45, 240, 18);
    animateStagger(container.querySelectorAll(".process-item-row"), "fadeInRight", 30, 220, 20);
    animateStagger(container.querySelectorAll("tbody tr"), "fadeInLeft", 20, 240, 20);
    animateStagger(container.querySelectorAll(".month-bar-col"), "fadeInUp", 35, 260, 14);
    animateStagger(container.querySelectorAll(".month-bar-col .bar"), "zoomInUp", 15, 280, 48);

    container.querySelectorAll("section.panel.danger-border .panel-title, .is-overdue .badge-red").forEach(el => {
      animateEl(el, "pulse", "animate__faster");
    });
  } else if (reason === "period-change") {
    animateEl(document.getElementById("periodCaption"), "fadeInLeft", "animate__faster");
    animateEl(container, "fadeIn", "animate__faster");
    animateStagger(container.querySelectorAll(".kpi-value"), "flipInX", 30, 200, 12);
    animateStagger(container.querySelectorAll(".month-bar-col .bar"), "zoomInUp", 15, 240, 48);
    animateStagger(container.querySelectorAll("tbody tr"), "fadeIn", 18, 200, 20);
  } else if (reason === "filter-change") {
    const activePill = container.querySelector(".filter-pill.active");
    if (activePill) animateEl(activePill, "rubberBand", "animate__faster");
    animateStagger(container.querySelectorAll(".order-card, .client-process-card"), "zoomIn", 35, 200, 18);
    animateStagger(container.querySelectorAll(".process-item-row"), "fadeInRight", 25, 180, 20);
  } else if (reason === "item-added" && targetId) {
    const safeId = (window.CSS && CSS.escape) ? CSS.escape(targetId) : targetId;
    const el = container.querySelector(`[data-item-id="${safeId}"]`);
    if (el) {
      el.classList.add("anim-flash-row");
      const anim = (el.classList.contains("order-card") || el.classList.contains("process-item-row"))
        ? "bounceIn"
        : "backInLeft";
      animateEl(el, anim, "animate__faster");
      setTimeout(() => el.classList.remove("anim-flash-row"), 950);
    }
  } else if (reason === "item-updated" && targetId) {
    const safeId = (window.CSS && CSS.escape) ? CSS.escape(targetId) : targetId;
    const el = container.querySelector(`[data-item-id="${safeId}"]`);
    if (el) {
      const flashClass = targetType === "celebrate"
        ? "anim-flash-success"
        : (targetType === "warn" ? "anim-flash-warn" : "anim-flash-row");
      const anim = targetType === "celebrate"
        ? "tada"
        : (targetType === "warn" ? "wobble" : "pulse");
      el.classList.add(flashClass);
      animateEl(el, anim, "animate__faster");
      setTimeout(() => el.classList.remove(flashClass), 950);
    }
  } else if (reason === "edit-start") {
    const formPanel = container.querySelector("section.panel");
    if (formPanel) {
      animateEl(formPanel, "pulse", "animate__faster");
      formPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      const firstInput = formPanel.querySelector("input:not([type='hidden'])");
      if (firstInput) {
        firstInput.focus();
        animateEl(firstInput, "flash", "animate__faster");
      }
    }
  } else if (reason === "confirm-delete") {
    const btn = container.querySelector("button.confirming");
    if (btn) animateEl(btn, "wobble", "animate__faster");
  } else if (reason === "item-deleted") {
    const listPanel = container.querySelectorAll("section.panel")[1] || container;
    animateEl(listPanel, "fadeIn", "animate__faster");
  } else if (reason === "data-sync") {
    animateEl(container, "fadeIn", "animate__faster");
    animateStagger(container.querySelectorAll(".kpi-value"), "flipInX", 25, 180, 12);
    animateStagger(container.querySelectorAll("section.panel"), "fadeInUp", 45, 200, 10);
  }

  // Reset para que renders silenciosos posteriores no repitan animaciones de entrada completas
  uiAnim.reason = "none";
  uiAnim.targetId = null;
  uiAnim.targetType = null;
}

// Micro-animaciones globales no invasivas en clics (logo, WhatsApp, botones)
document.addEventListener("click", (e) => {
  const logo = e.target.closest(".logo-plate");
  if (logo) {
    animateEl(logo, "rubberBand", "animate__faster");
    return;
  }
  const waBtn = e.target.closest(".btn-wa");
  if (waBtn) {
    animateEl(waBtn, "tada", "animate__faster");
    return;
  }
  const btn = e.target.closest("button.btn:not(.confirming)");
  if (btn && !btn.closest("#tabsNav")) {
    animateEl(btn, "pulse", "animate__faster");
  }
});

function showToast(msg) {
  const el = document.getElementById("toast");
  clearTimeout(window._toastTimer);
  clearTimeout(window._toastHideTimer);
  el.textContent = msg;
  el.style.display = "block";
  animateEl(el, "fadeInUp", "animate__faster");
  window._toastTimer = setTimeout(() => {
    animateEl(el, "fadeOutDown", "animate__faster");
    window._toastHideTimer = setTimeout(() => {
      el.style.display = "none";
    }, 320);
  }, 2600);
}

