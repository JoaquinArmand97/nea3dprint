// =========================================================================
// CONEXIÓN CLOUDFLARE + PERSISTENCIA
// =========================================================================
function updateSyncUI(status, text) {
  const dot = document.getElementById("syncDot");
  const label = document.getElementById("syncText");
  const pill = document.getElementById("syncStatusPill");
  dot.className = "sync-dot " + status;
  label.textContent = text;
  if (uiAnim.lastSyncStatus !== status) {
    uiAnim.lastSyncStatus = status;
    if (status === "online") animateEl(pill, "pulse", "animate__faster");
    else if (status === "error") animateEl(pill, "headShake", "animate__faster");
  }
}

async function loadFromCloud() {
  updateSyncUI("saving", "Sincronizando...");
  try {
    const res = await fetch("/api/data", {
      headers: { "Authorization": `Bearer ${authToken}` }
    });
    if (res.status === 401) {
      logout();
      return;
    }
    const json = await res.json();
    if (json.ok) {
      if (json.data) {
        state = normalizeImportedState(json.data);
        localStorage.setItem(STORAGE_KEY_LOCAL, JSON.stringify(state));
      } else {
        // Primera vez en la nube: subir el estado inicial
        await saveState(true);
      }
      updateSyncUI("online", `Nube (${json.storage})`);
      if (uiAnim.reason === "none") queueAnim("data-sync");
      refreshAll();
    } else {
      updateSyncUI("error", "Sin KV/D1");
      showToast(json.error || "Revisá el binding KV en Cloudflare");
    }
  } catch (e) {
    updateSyncUI("error", "Offline (copia local)");
    const cached = localStorage.getItem(STORAGE_KEY_LOCAL);
    if (cached) state = normalizeImportedState(JSON.parse(cached));
    if (uiAnim.reason === "none") queueAnim("data-sync");
    refreshAll();
  }
}

async function saveState(silent = false) {
  localStorage.setItem(STORAGE_KEY_LOCAL, JSON.stringify(state));
  if (!isCloudMode) {
    updateSyncUI("local", "Modo Local");
    refreshAll();
    return;
  }
  updateSyncUI("saving", "Guardando...");
  refreshAll();
  try {
    const res = await fetch("/api/data", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${authToken}`
      },
      body: JSON.stringify({ data: state })
    });
    const json = await res.json();
    if (json.ok) {
      updateSyncUI("online", `Nube (${json.storage})`);
      if (!silent) showToast("Guardado en la nube ✓");
    } else {
      updateSyncUI("error", "Error nube");
      showToast(json.error || "No se pudo guardar en Cloudflare");
    }
  } catch (e) {
    updateSyncUI("error", "Guardado local");
  }
}

// Inicializar sesión al abrir
async function initAuth() {
  try {
    const res = await fetch("/api/auth", {
      headers: authToken ? { "Authorization": `Bearer ${authToken}` } : {}
    });
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("No Cloudflare Functions");
    }
    const json = await res.json();
    if (json.configured === false) {
      document.getElementById("loginError").textContent =
        "Falta configurar la variable APP_PASSWORD en Cloudflare Pages -> Settings -> Variables.";
      const fb = document.getElementById("localFallbackWrap");
      fb.classList.remove("hidden");
      animateEl(fb, "fadeInUp", "animate__faster");
      return;
    }
    if (json.ok && authToken) {
      enterApp(true);
    }
  } catch {
    // Abierto como archivo local o preview estático sin backend /api/auth
    const fb = document.getElementById("localFallbackWrap");
    fb.classList.remove("hidden");
    animateEl(fb, "fadeInUp", "animate__faster");
  }
}

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pwd = document.getElementById("loginPassword").value;
  const remember = document.getElementById("rememberSession").checked;
  const errEl = document.getElementById("loginError");
  const loginBox = document.querySelector(".login-box");
  errEl.textContent = "Verificando...";

  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pwd })
    });
    const json = await res.json();
    if (json.ok) {
      authToken = json.token;
      if (remember) {
        localStorage.setItem("nea3d_token", authToken);
      } else {
        sessionStorage.setItem("nea3d_token", authToken);
      }
      errEl.textContent = "";
      enterApp(true);
    } else {
      errEl.textContent = json.error || "Contraseña incorrecta";
      animateEl(loginBox, "shakeX", "animate__faster");
      animateEl(errEl, "fadeIn", "animate__faster");
    }
  } catch {
    errEl.textContent = "Servidor Cloudflare no detectado. Usá el botón de Modo Local abajo.";
    animateEl(loginBox, "shakeX", "animate__faster");
    const fb = document.getElementById("localFallbackWrap");
    fb.classList.remove("hidden");
    animateEl(fb, "fadeInUp", "animate__faster");
  }
});

document.getElementById("btnEnterLocal").addEventListener("click", () => {
  isCloudMode = false;
  const cached = localStorage.getItem(STORAGE_KEY_LOCAL);
  if (cached) {
    try { state = normalizeImportedState(JSON.parse(cached)); } catch {}
  }
  enterApp(false);
});

function enterApp(cloud) {
  isCloudMode = cloud;
  document.getElementById("loginScreen").classList.add("hidden");
  const root = document.getElementById("appRoot");
  root.classList.remove("hidden");
  animateEl(document.getElementById("headerLogo"), "bounceInLeft", "animate__faster");
  animateEl(document.querySelector(".header-subtitle"), "fadeInDown", "animate__faster");
  animateEl(document.querySelector(".header-controls"), "fadeInRight", "animate__faster");
  animateEl(document.querySelector(".filament-track"), "fadeIn", "animate__faster");
  animateStagger(document.querySelectorAll("#tabsNav .tab-btn"), "fadeInUp", 30, 240, 12);
  queueAnim("app-enter");
  if (cloud) {
    loadFromCloud();
  } else {
    updateSyncUI("local", "Modo Local");
    refreshAll();
  }
}

function logout() {
  authToken = "";
  localStorage.removeItem("nea3d_token");
  sessionStorage.removeItem("nea3d_token");
  document.getElementById("appRoot").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  animateEl(document.querySelector(".login-box"), "backInDown", "animate__faster");
  animateEl(document.getElementById("loginLogo"), "bounceInDown", "animate__faster");
  document.getElementById("loginPassword").value = "";
}

document.getElementById("btnLogout").addEventListener("click", logout);
document.getElementById("btnForceSync").addEventListener("click", (e) => {
  animateEl(e.currentTarget, "rotateIn", "animate__faster");
  if (isCloudMode) {
    queueAnim("data-sync");
    loadFromCloud();
  } else {
    showToast("Estás en Modo Local");
  }
});

