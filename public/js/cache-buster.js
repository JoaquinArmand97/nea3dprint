// =========================================================================
// LIMPIEZA DE CACHÉ (ESTILOS + SCRIPTS + CACHE STORAGE) SIN AFECTAR LA LÓGICA
// =========================================================================
(function () {
  const APP_VERSION = "2026.12.17.1";
  const CSS_CACHE_KEY = "nea3d_css_last_bust";
  const RESUME_REFRESH_MS = 3 * 60 * 1000; // 3 min al volver a la pestaña en celular
  let lastResumeBustAt = Date.now();
  let updateNoticeShown = false;

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
    const coarsePointer = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return uaMobile || coarsePointer;
  }

  function isLocalAsset(rawHref) {
    if (!rawHref) return false;
    const trimmed = rawHref.trim();
    if (!trimmed) return false;
    try {
      const resolved = new URL(trimmed, window.location.href);
      return resolved.origin === window.location.origin;
    } catch {
      return trimmed.startsWith("/") || !/^https?:\/\//i.test(trimmed);
    }
  }

  function buildFreshUrl(rawHref, bustToken) {
    try {
      const url = new URL(rawHref, window.location.href);
      url.searchParams.set("_cb", bustToken);
      return url.pathname + url.search + url.hash;
    } catch {
      const clean = rawHref.split("?")[0];
      return `${clean}?_cb=${bustToken}`;
    }
  }

  function reloadStylesheetLink(oldLink, bustToken) {
    return new Promise((resolve) => {
      const rawHref = oldLink.getAttribute("href") || "";
      const freshHref = buildFreshUrl(rawHref, bustToken);

      const freshLink = document.createElement("link");
      freshLink.rel = "stylesheet";
      freshLink.href = freshHref;
      freshLink.dataset.cacheBusted = bustToken;
      if (oldLink.id) freshLink.dataset.origId = oldLink.id;

      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };

      // Solo reemplaza el CSS anterior cuando el nuevo terminó de cargar (evita parpadeo)
      freshLink.onload = () => {
        const origId = oldLink.id;
        if (oldLink.parentNode) oldLink.parentNode.removeChild(oldLink);
        if (origId) freshLink.id = origId;
        done(true);
      };

      // Si no hay conexión, conserva el estilo anterior sin romper la pantalla
      freshLink.onerror = () => {
        if (freshLink.parentNode) freshLink.parentNode.removeChild(freshLink);
        done(false);
      };

      oldLink.parentNode.insertBefore(freshLink, oldLink.nextSibling);
    });
  }

  async function clearBrowserCacheStorage() {
    if (!("caches" in window)) return 0;
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
      return keys.length;
    } catch {
      return 0;
    }
  }

  async function unregisterServiceWorkers() {
    if (!("serviceWorker" in navigator)) return 0;
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      return regs.length;
    } catch {
      return 0;
    }
  }

  /**
   * Fuerza la recarga limpia de las hojas de estilo locales y limpia CacheStorage.
   * Uso manual: clearStylesCache() o clearStylesCache({ reloadPage: true })
   */
  window.clearStylesCache = async function clearStylesCache(options = {}) {
    const {
      silent = false,
      onlyMobile = false,
      reloadPage = false
    } = options;

    if (onlyMobile && !isMobileDevice()) {
      return { skipped: true, reloaded: 0, clearedCaches: 0 };
    }

    const bustToken = String(Date.now());
    const clearedCaches = await clearBrowserCacheStorage();

    if (reloadPage) {
      await unregisterServiceWorkers();
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("_cb", bustToken);
      window.location.replace(nextUrl.toString());
      return { skipped: false, reloaded: 0, clearedCaches };
    }

    const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .filter((l) => isLocalAsset(l.getAttribute("href")));

    const results = await Promise.all(links.map((l) => reloadStylesheetLink(l, bustToken)));
    const reloaded = results.filter(Boolean).length;

    lastResumeBustAt = Date.now();
    try {
      sessionStorage.setItem(CSS_CACHE_KEY, bustToken);
    } catch {}

    if (!silent && typeof showToast === "function") {
      showToast(reloaded > 0 ? "Estilos actualizados sin caché ✓" : "No se pudieron recargar los estilos");
    }

    return { skipped: false, reloaded, clearedCaches };
  };

  /**
   * Limpia CacheStorage, Service Workers y fuerza la descarga nueva de HTML, CSS y JS
   * conservando la sesión (nea3d_token) y la copia local de seguridad.
   */
  window.hardResetAppCache = async function hardResetAppCache() {
    if (typeof showToast === "function") {
      showToast("Limpiando caché y recargando la última versión...");
    }

    const bustToken = String(Date.now());
    await clearBrowserCacheStorage();
    await unregisterServiceWorkers();

    // Sobrescribir la caché HTTP del navegador para HTML, CSS y JS locales
    const localUrls = new Set([window.location.pathname || "/"]);
    document.querySelectorAll('link[rel="stylesheet"]').forEach((el) => {
      const href = el.getAttribute("href");
      if (isLocalAsset(href)) localUrls.add(href.split("?")[0]);
    });
    document.querySelectorAll("script[src]").forEach((el) => {
      const src = el.getAttribute("src");
      if (isLocalAsset(src)) localUrls.add(src.split("?")[0]);
    });

    await Promise.all(
      Array.from(localUrls).map((u) =>
        fetch(u, { cache: "reload" }).catch(() => {})
      )
    );

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set("_cb", bustToken);
    window.location.replace(nextUrl.toString());
  };

  async function checkForAppUpdate() {
    if (updateNoticeShown || window.location.protocol === "file:") return;
    try {
      const res = await fetch(`/version.json?_ts=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const info = await res.json();
      if (info && info.version && info.version !== APP_VERSION) {
        updateNoticeShown = true;
        if (typeof showToast === "function") {
          showToast("Hay una nueva versión disponible. Tocá 🧹 Caché para actualizar.");
        }
      }
    } catch {}
  }

  // 1. Al cargar en móviles, invalida cualquier copia vieja en caché del CSS local
  if (isMobileDevice()) {
    window.clearStylesCache({ silent: true });
  }

  // 2. Safari iOS / Chrome móvil (bfcache al volver atrás o reabrir desde segundo plano)
  window.addEventListener("pageshow", (event) => {
    if (event.persisted || isMobileDevice()) {
      window.clearStylesCache({ silent: true });
    }
    checkForAppUpdate();
  });

  // 3. Al retomar la app en el celular luego de varios minutos en segundo plano
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (isMobileDevice() && Date.now() - lastResumeBustAt >= RESUME_REFRESH_MS) {
        window.clearStylesCache({ silent: true });
      }
      checkForAppUpdate();
    }
  });

  // 4. Botones de limpieza total de caché (Header y Login)
  const btnClearCache = document.getElementById("btnClearCache");
  if (btnClearCache) {
    btnClearCache.addEventListener("click", (e) => {
      if (typeof animateEl === "function") animateEl(e.currentTarget, "rotateIn", "animate__faster");
      window.hardResetAppCache();
    });
  }

  const btnClearCacheLogin = document.getElementById("btnClearCacheLogin");
  if (btnClearCacheLogin) {
    btnClearCacheLogin.addEventListener("click", (e) => {
      if (typeof animateEl === "function") animateEl(e.currentTarget, "pulse", "animate__faster");
      window.hardResetAppCache();
    });
  }

  // 5. Al tocar el botón de sincronización (↻) en el header, también refresca estilos
  const syncBtn = document.getElementById("btnForceSync");
  if (syncBtn) {
    syncBtn.addEventListener("click", () => {
      window.clearStylesCache({ silent: true });
    });
  }
})();
