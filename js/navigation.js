import { db, doc, updateDoc } from "./firebase-config.js";
import { state, switchView, daysSince, showToast } from "./state.js";
import { openProductDetailModal, openCatalogView } from "./catalog.js";

/**
 * Renderiza los sectores raíz (Nivel 1: espacios grandes sin precio)
 */
export function renderRootSectors() {
  const container = document.getElementById("root-sectors-grid");
  if (!container) return;

  const roots = state.sectors.filter((s) => !s.parentId || s.parentId === "ROOT");
  container.classList.toggle("list-mode", state.config.layoutGrid === "list");

  if (roots.length === 0) {
    container.innerHTML = `
      <div class="editor-card" style="grid-column: 1 / -1; text-align:center;">
        <p class="muted-text">Aún no hay espacios creados (ej. Tienda Ollas, Tienda Tramontina, Tienda Afuera).</p>
        <p class="muted-text">Entra a <strong>Modo Edición</strong> abajo para agregar el primero.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = "";
  roots.forEach((sec) => {
    container.appendChild(createSectorCard(sec));
  });
}

function createSectorCard(sector) {
  const card = document.createElement("article");
  card.className = "sector-card";
  const isProductMode = sector.mode === "products";

  card.innerHTML = `
    <img src="${sector.photoUrl}" alt="${sector.name}" class="sector-card-img" loading="lazy" />
    <div class="sector-card-body">
      <div>
        <div class="sector-card-title">${sector.name}</div>
        ${sector.description ? `<div class="muted-text">${sector.description}</div>` : ""}
      </div>
      <span class="sector-pill ${isProductMode ? "prod" : "sub"}">
        ${isProductMode ? "Ver precios →" : "Entrar →"}
      </span>
    </div>
  `;

  card.addEventListener("click", () => enterSector(sector.id));
  return card;
}

/**
 * Entra a un sector y actualiza su fecha de última visita
 */
export async function enterSector(sectorId) {
  const sector = state.sectors.find((s) => s.id === sectorId);
  if (!sector) return;

  // Reconstruir ruta exacta desde la raíz hasta este sector
  state.currentPath = buildPathToSector(sectorId);
  switchView("view-sector");
  renderCurrentSectorView();

  // Registrar visita en segundo plano
  try {
    await updateDoc(doc(db, "sectors", sectorId), {
      lastVisitedAt: Date.now()
    });
  } catch (e) {
    console.warn("No se pudo registrar visita:", e);
  }
}

export function buildPathToSector(sectorId) {
  const path = [];
  let curr = state.sectors.find((s) => s.id === sectorId);
  const guard = new Set();
  while (curr && !guard.has(curr.id)) {
    guard.add(curr.id);
    path.unshift(curr.id);
    if (!curr.parentId || curr.parentId === "ROOT") break;
    curr = state.sectors.find((s) => s.id === curr.parentId);
  }
  return path;
}

/**
 * Renderiza la vista interna de cualquier sector (miga de pan, alertas, subsectores o productos con precio)
 */
export function renderCurrentSectorView() {
  const currentId = state.currentPath[state.currentPath.length - 1];
  const sector = state.sectors.find((s) => s.id === currentId);
  if (!sector) {
    switchView("view-home");
    return;
  }

  renderBreadcrumbs();
  renderReviewBanner(sector);

  document.getElementById("current-sector-title").textContent = sector.name;
  document.getElementById("current-sector-desc").textContent = sector.description || "";

  const contentArea = document.getElementById("sector-content-area");
  contentArea.innerHTML = "";

  if (sector.mode === "products") {
    // Nivel con foto interactiva donde DESTACA EL PRECIO
    const wrapper = document.createElement("div");
    wrapper.className = "interactive-photo-box";
    wrapper.innerHTML = `<img src="${sector.photoUrl}" alt="${sector.name}" />`;

    const pins = Array.isArray(sector.pins) ? sector.pins : [];
    pins.forEach((pin) => {
      const prod = state.products.find((p) => p.id === pin.productId);
      if (!prod) return;

      const hotspot = document.createElement("button");
      hotspot.type = "button";
      hotspot.className = "price-hotspot";
      hotspot.style.left = `${pin.x}%`;
      hotspot.style.top = `${pin.y}%`;
      hotspot.textContent = `Bs. ${Number(prod.price).toFixed(2)}`;
      hotspot.title = prod.name;

      hotspot.addEventListener("click", (e) => {
        e.stopPropagation();
        openProductDetailModal(prod);
      });

      wrapper.appendChild(hotspot);
    });

    contentArea.appendChild(wrapper);

    if (pins.length === 0) {
      const emptyNote = document.createElement("p");
      emptyNote.className = "muted-text";
      emptyNote.style.marginTop = "0.75rem";
      emptyNote.textContent = "Aún no hay precios ubicados en esta foto. Agrégalos desde el Modo Edición.";
      contentArea.appendChild(emptyNote);
    }
  } else {
    // Nivel de subsectores (muebles, vitrinas, etc. SIN precio)
    const children = state.sectors.filter((s) => s.parentId === sector.id);
    const grid = document.createElement("div");
    grid.className = "sectors-grid";
    if (state.config.layoutGrid === "list") grid.classList.add("list-mode");

    if (children.length === 0) {
      grid.innerHTML = `
        <div class="editor-card" style="grid-column: 1 / -1;">
          <p class="muted-text">Este espacio aún no tiene subsecciones cargadas. Puedes agregarlas en Modo Edición.</p>
        </div>
      `;
    } else {
      children.forEach((child) => grid.appendChild(createSectorCard(child)));
    }
    contentArea.appendChild(grid);
  }
}

function renderBreadcrumbs() {
  const bar = document.getElementById("breadcrumb-bar");
  if (!bar) return;
  bar.innerHTML = "";

  const homeBtn = document.createElement("button");
  homeBtn.className = "breadcrumb-item";
  homeBtn.textContent = "🏠 Inicio";
  homeBtn.addEventListener("click", () => {
    state.currentPath = [];
    switchView("view-home");
  });
  bar.appendChild(homeBtn);

  state.currentPath.forEach((id, idx) => {
    const sec = state.sectors.find((s) => s.id === id);
    if (!sec) return;

    const sep = document.createElement("span");
    sep.className = "breadcrumb-sep";
    sep.textContent = "›";
    bar.appendChild(sep);

    const btn = document.createElement("button");
    btn.className = "breadcrumb-item";
    btn.textContent = sec.name;
    btn.addEventListener("click", () => {
      state.currentPath = state.currentPath.slice(0, idx + 1);
      renderCurrentSectorView();
    });
    bar.appendChild(btn);
  });
}

function renderReviewBanner(sector) {
  const banner = document.getElementById("sector-review-banner");
  const dot = document.getElementById("sector-traffic-dot");
  const text = document.getElementById("sector-review-text");
  if (!banner) return;

  const daysPhoto = daysSince(sector.photoUpdatedAt);
  const daysVisit = daysSince(sector.lastVisitedAt);

  const needsVisitAlert = daysVisit >= (state.config.visitAlertDays || 15);
  const isDanger = daysPhoto >= (state.config.dangerDays || 30);
  const isWarn = daysPhoto >= (state.config.warnDays || 15);

  if (!needsVisitAlert && !isWarn && !isDanger) {
    banner.classList.add("hidden");
    return;
  }

  banner.classList.remove("hidden");
  dot.className = "traffic-dot " + (isDanger ? "danger" : "warn");

  if (isDanger || isWarn) {
    text.textContent = `La foto de este sector lleva ${daysPhoto} día(s) sin actualizarse. ¿Sigue igual?`;
  } else {
    text.textContent = `No se entraba a revisar este sector hace ${daysVisit} día(s). Confirma si todo está al día.`;
  }

  document.getElementById("btn-banner-dismiss").onclick = async () => {
    try {
      await updateDoc(doc(db, "sectors", sector.id), {
        photoUpdatedAt: Date.now(),
        lastVisitedAt: Date.now()
      });
      banner.classList.add("hidden");
      showToast("✓ Vigencia confirmada. Alerta quitada.");
    } catch (err) {
      showToast("Error al confirmar vigencia");
    }
  };
}

/**
 * Renderiza la vista de Historial y Semáforo
 */
export function renderHistoryView() {
  const container = document.getElementById("history-list-container");
  const badge = document.getElementById("history-badge");
  if (!container) return;

  let alertsCount = 0;
  container.innerHTML = "";

  if (state.sectors.length === 0) {
    container.innerHTML = `<p class="muted-text">No hay sectores registrados todavía.</p>`;
    return;
  }

  state.sectors.forEach((sec) => {
    const daysPhoto = daysSince(sec.photoUpdatedAt);
    const isDanger = daysPhoto >= (state.config.dangerDays || 30);
    const isWarn = daysPhoto >= (state.config.warnDays || 15);
    if (isDanger || isWarn) alertsCount++;

    const statusClass = isDanger ? "danger" : isWarn ? "warn" : "";
    const statusLabel = isDanger
      ? `🔴 Urgente (${daysPhoto} días)`
      : isWarn
      ? `🟡 Revisar (${daysPhoto} días)`
      : `🟢 Al día (${daysPhoto} días)`;

    const row = document.createElement("div");
    row.className = "history-row";
    row.innerHTML = `
      <div style="display:flex; align-items:center; gap:0.6rem;">
        <span class="traffic-dot ${statusClass}"></span>
        <div>
          <strong>${sec.name}</strong>
          <div class="muted-text">${statusLabel}</div>
        </div>
      </div>
      <button class="btn btn-sm btn-secondary">Ver sector</button>
    `;
    row.querySelector("button").addEventListener("click", () => enterSector(sec.id));
    container.appendChild(row);
  });

  if (badge) {
    badge.textContent = alertsCount;
    badge.classList.toggle("hidden", alertsCount === 0);
  }
}

export function initNavigationEvents() {
  document.getElementById("btn-sector-catalog-all")?.addEventListener("click", () => {
    openCatalogView(null);
  });

  document.getElementById("btn-sector-catalog-subtree")?.addEventListener("click", () => {
    const currentId = state.currentPath[state.currentPath.length - 1] || null;
    openCatalogView(currentId);
  });

  document.getElementById("btn-open-history")?.addEventListener("click", () => {
    renderHistoryView();
    switchView("view-history");
  });

  document.getElementById("btn-close-history")?.addEventListener("click", () => {
    switchView("view-home");
  });
}
