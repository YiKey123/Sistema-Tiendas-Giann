import { state, switchView } from "./state.js";

/**
 * Abre la vista de catálogo:
 * @param {string|null} scopeSectorId - null para toda la tienda, o un ID de sector para filtrar de ese nivel hacia abajo
 */
export function openCatalogView(scopeSectorId = null) {
  state.catalogScopeSectorId = scopeSectorId;
  const titleEl = document.getElementById("catalog-view-title");

  if (scopeSectorId) {
    const sec = state.sectors.find((s) => s.id === scopeSectorId);
    titleEl.textContent = `Productos en: ${sec ? sec.name : "Sector"} (y subniveles)`;
  } else {
    titleEl.textContent = "Catálogo General de Productos";
  }

  populateFilterSelects();
  renderCatalogList();
  switchView("view-catalog");
}

/**
 * Obtiene todos los IDs descendientes (de ese sector hacia abajo)
 */
function getSubtreeSectorIds(rootId) {
  const ids = new Set([rootId]);
  let added = true;
  while (added) {
    added = false;
    state.sectors.forEach((s) => {
      if (ids.has(s.parentId) && !ids.has(s.id)) {
        ids.add(s.id);
        added = true;
      }
    });
  }
  return ids;
}

/**
 * Devuelve los productos que pertenecen a un subárbol específico
 */
function getProductsInSubtree(rootId) {
  const validSectorIds = getSubtreeSectorIds(rootId);
  const productIds = new Set();

  state.sectors.forEach((sec) => {
    if (validSectorIds.has(sec.id) && Array.isArray(sec.pins)) {
      sec.pins.forEach((p) => productIds.add(p.productId));
    }
  });

  return state.products.filter((prod) => productIds.has(prod.id));
}

function populateFilterSelects() {
  const typeSel = document.getElementById("filter-type");
  const colorSel = document.getElementById("filter-color");
  const finishSel = document.getElementById("filter-finish");
  const hardSel = document.getElementById("filter-hardness");

  const types = [...new Set(state.productTypes)].sort((a, b) => a.localeCompare(b));
  const colors = [...new Set(state.products.map((p) => p.color).filter(Boolean))].sort();
  const finishes = [...new Set(state.products.map((p) => p.finish).filter(Boolean))].sort();
  const hardnesses = [...new Set(state.products.map((p) => p.hardness).filter(Boolean))].sort();

  fillOptions(typeSel, "Todos los tipos", types);
  fillOptions(colorSel, "Cualquier color/etiqueta", colors);
  fillOptions(finishSel, "Cualquier acabado", finishes);
  fillOptions(hardSel, "Cualquier dureza", hardnesses);
}

function fillOptions(selectEl, defaultLabel, items) {
  if (!selectEl) return;
  const currentVal = selectEl.value;
  selectEl.innerHTML = `<option value="">${defaultLabel}</option>`;
  items.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item;
    opt.textContent = item;
    selectEl.appendChild(opt);
  });
  selectEl.value = items.includes(currentVal) ? currentVal : "";
}

export function renderCatalogList() {
  const container = document.getElementById("catalog-groups-container");
  if (!container) return;

  const query = (document.getElementById("catalog-search-input")?.value || "").trim().toLowerCase();
  const typeFilter = document.getElementById("filter-type")?.value || "";
  const colorFilter = document.getElementById("filter-color")?.value || "";
  const finishFilter = document.getElementById("filter-finish")?.value || "";
  const hardFilter = document.getElementById("filter-hardness")?.value || "";
  const sortOrder = document.getElementById("sort-order")?.value || "alpha-asc";

  let list = state.catalogScopeSectorId
    ? getProductsInSubtree(state.catalogScopeSectorId)
    : [...state.products];

  // Filtrado por texto (código, nombre, color, tamaño, acabado, dureza, descripción)
  if (query) {
    list = list.filter((p) => {
      const blob = [p.code, p.name, p.color, p.size, p.finish, p.hardness, p.description, p.type]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(query);
    });
  }

  if (typeFilter) list = list.filter((p) => p.type === typeFilter);
  if (colorFilter) list = list.filter((p) => p.color === colorFilter);
  if (finishFilter) list = list.filter((p) => p.finish === finishFilter);
  if (hardFilter) list = list.filter((p) => p.hardness === hardFilter);

  // Orden ascendente / descendente
  list.sort((a, b) => {
    if (sortOrder === "alpha-asc") return a.name.localeCompare(b.name);
    if (sortOrder === "alpha-desc") return b.name.localeCompare(a.name);
    if (sortOrder === "price-asc") return Number(a.price) - Number(b.price);
    if (sortOrder === "price-desc") return Number(b.price) - Number(a.price);
    return 0;
  });

  if (list.length === 0) {
    container.innerHTML = `<p class="muted-text">No se encontraron productos con esos filtros.</p>`;
    return;
  }

  // Agrupar por tipo en orden alfabético
  const groups = {};
  list.forEach((prod) => {
    const t = prod.type || "Otros";
    if (!groups[t]) groups[t] = [];
    groups[t].push(prod);
  });

  const sortedTypes = Object.keys(groups).sort((a, b) => a.localeCompare(b));
  container.innerHTML = "";

  sortedTypes.forEach((typeName) => {
    const sec = document.createElement("section");
    sec.className = "catalog-group-section";
    sec.innerHTML = `<h3 class="catalog-group-title">${typeName}</h3>`;

    const grid = document.createElement("div");
    grid.className = "catalog-cards-grid";

    groups[typeName].forEach((prod) => {
      const card = document.createElement("article");
      card.className = "product-card";
      card.innerHTML = `
        ${prod.photoUrl ? `<img src="${prod.photoUrl}" alt="${prod.name}" class="product-card-img" loading="lazy" />` : ""}
        <div class="product-card-body">
          <strong>${prod.name}</strong>
          <div class="product-price-tag">Bs. ${Number(prod.price).toFixed(2)}</div>
          <ul class="product-meta-list">
            ${prod.code ? `<li><strong>Código:</strong> ${prod.code}</li>` : ""}
            ${prod.color ? `<li><strong>Color/Etiq.:</strong> ${prod.color}</li>` : ""}
            ${prod.size ? `<li><strong>Tamaño:</strong> ${prod.size}</li>` : ""}
            ${prod.finish ? `<li><strong>Acabado:</strong> ${prod.finish}</li>` : ""}
            ${prod.hardness ? `<li><strong>Dureza:</strong> ${prod.hardness}</li>` : ""}
          </ul>
          ${prod.description ? `<p class="muted-text">${prod.description}</p>` : ""}
        </div>
      `;
      card.style.cursor = "pointer";
      card.addEventListener("click", () => openProductDetailModal(prod));
      grid.appendChild(card);
    });

    sec.appendChild(grid);
    container.appendChild(sec);
  });
}

/**
 * Modal que muestra todos los detalles al tocar un precio en una foto o tarjeta
 */
export function openProductDetailModal(prod) {
  const modal = document.getElementById("modal-product-detail");
  const body = document.getElementById("product-detail-body");
  if (!modal || !body) return;

  body.innerHTML = `
    ${prod.photoUrl ? `<img src="${prod.photoUrl}" alt="${prod.name}" style="width:100%; max-height:260px; object-fit:contain; border-radius:10px; margin-bottom:0.75rem;" />` : ""}
    <span class="sector-pill sub">${prod.type || "Producto"}</span>
    <h2 style="margin:0.4rem 0;">${prod.name}</h2>
    <div style="font-size:1.5rem; font-weight:800; color:var(--btn-primary-bg); margin-bottom:0.65rem;">
      Bs. ${Number(prod.price).toFixed(2)}
    </div>
    <ul class="product-meta-list" style="display:flex; flex-direction:column; gap:0.3rem; font-size:0.95rem;">
      ${prod.code ? `<li><strong>Código:</strong> ${prod.code}</li>` : "<li><strong>Código:</strong> Sin código</li>"}
      ${prod.color ? `<li><strong>Color / Etiqueta:</strong> ${prod.color}</li>` : ""}
      ${prod.size ? `<li><strong>Tamaño / Medida:</strong> ${prod.size}</li>` : ""}
      ${prod.finish ? `<li><strong>Acabado:</strong> ${prod.finish}</li>` : ""}
      ${prod.hardness ? `<li><strong>Dureza / Grosor:</strong> ${prod.hardness}</li>` : ""}
    </ul>
    ${prod.description ? `<p style="margin-top:0.75rem;">${prod.description}</p>` : ""}
  `;

  modal.classList.remove("hidden");
}

export function initCatalogEvents() {
  document.getElementById("btn-open-catalog-home")?.addEventListener("click", () => {
    openCatalogView(null);
  });

  document.getElementById("btn-close-catalog")?.addEventListener("click", () => {
    if (state.currentPath.length > 0) {
      switchView("view-sector");
    } else {
      switchView("view-home");
    }
  });

  ["catalog-search-input", "filter-type", "filter-color", "filter-finish", "filter-hardness", "sort-order"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", renderCatalogList);
    document.getElementById(id)?.addEventListener("change", renderCatalogList);
  });

  document.getElementById("btn-close-product-modal")?.addEventListener("click", () => {
    document.getElementById("modal-product-detail")?.classList.add("hidden");
  });
}
