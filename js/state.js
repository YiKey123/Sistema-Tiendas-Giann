export const DEFAULT_CONFIG = {
  title: "Tienda de Ollas y Menaje",
  subtitle: "Explora nuestras secciones o busca un producto",
  pin: "1234",
  fontSize: 16,
  breadcrumbSize: 14,
  bgLight: "#f5f7fa",
  btnPrimary: "#0f766e",
  btnText: "#ffffff",
  breadcrumbColor: "#0f766e",
  layoutGrid: "grid",
  visitAlertDays: 15,
  warnDays: 15,
  dangerDays: 30,
  qrUrl: "",
  qrUpdatedAt: null
};

export const state = {
  config: { ...DEFAULT_CONFIG },
  sectors: [],
  products: [],
  productTypes: ["Ollas", "Sartenes", "Cubiertos", "Utensilios"],
  currentPath: [], // Array de IDs de sectores desde raíz hasta el actual
  isEditorUnlocked: false,
  catalogScopeSectorId: null // null = toda la tienda, o ID = de ese nivel hacia abajo
};

/**
 * Muestra una notificación rápida abajo
 */
export function showToast(msg) {
  const toast = document.getElementById("toast-notification");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 2800);
}

/**
 * Cambia entre las vistas principales (view-home, view-sector, view-catalog, view-history, view-editor)
 */
export function switchView(viewId) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  const target = document.getElementById(viewId);
  if (target) {
    target.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

/**
 * Aplica los estilos dinámicos guardados en Firestore
 */
export function applyAppearanceConfig(cfg = state.config) {
  const root = document.documentElement;
  root.style.setProperty("--base-font-size", `${cfg.fontSize || 16}px`);
  root.style.setProperty("--breadcrumb-size", `${cfg.breadcrumbSize || 14}px`);
  root.style.setProperty("--btn-primary-bg", cfg.btnPrimary || "#0f766e");
  root.style.setProperty("--btn-primary-text", cfg.btnText || "#ffffff");
  root.style.setProperty("--breadcrumb-color", cfg.breadcrumbColor || "#0f766e");

  const currentTheme = root.getAttribute("data-theme") || "light";
  if (currentTheme === "light") {
    root.style.setProperty("--bg-color", cfg.bgLight || "#f5f7fa");
  } else {
    root.style.removeProperty("--bg-color");
  }

  const titleEl = document.getElementById("system-title");
  const subEl = document.getElementById("system-subtitle");
  if (titleEl) titleEl.textContent = cfg.title || DEFAULT_CONFIG.title;
  if (subEl) subEl.textContent = cfg.subtitle || DEFAULT_CONFIG.subtitle;

  const rootGrid = document.getElementById("root-sectors-grid");
  if (rootGrid) {
    rootGrid.classList.toggle("list-mode", cfg.layoutGrid === "list");
  }
}

/**
 * Inicializa y guarda localmente por dispositivo el tema Claro / Oscuro (por defecto Claro)
 */
export function initLocalTheme() {
  const savedTheme = localStorage.getItem("tienda_theme") || "light";
  setLocalTheme(savedTheme);

  const btn = document.getElementById("btn-theme-toggle");
  if (btn) {
    btn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      const next = current === "light" ? "dark" : "light";
      setLocalTheme(next);
    });
  }
}

export function setLocalTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("tienda_theme", theme);
  const btn = document.getElementById("btn-theme-toggle");
  if (btn) {
    btn.textContent = theme === "light" ? "🌙" : "☀️";
  }
  applyAppearanceConfig(state.config);
}

/**
 * Calcula días transcurridos desde un timestamp ISO o milisegundos
 */
export function daysSince(timestamp) {
  if (!timestamp) return 999;
  const ms = typeof timestamp === "number" ? timestamp : Date.parse(timestamp);
  if (Number.isNaN(ms)) return 999;
  return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
}
