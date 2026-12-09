import {
  db,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  uploadImageToCloudinary
} from "./firebase-config.js";
import { state, switchView, showToast, applyAppearanceConfig } from "./state.js";

let selectedManageSectorId = "";

export function initEditorEvents() {
  // Botones para abrir modal de PIN (desde Inicio o desde Banner de alerta)
  document.getElementById("btn-open-editor-auth")?.addEventListener("click", openPinModal);
  document.getElementById("btn-banner-edit")?.addEventListener("click", openPinModal);

  document.getElementById("btn-cancel-pin")?.addEventListener("click", () => {
    document.getElementById("modal-pin")?.classList.add("hidden");
  });

  document.getElementById("btn-confirm-pin")?.addEventListener("click", verifyPinAndEnter);
  document.getElementById("pin-verify-input")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyPinAndEnter();
  });

  document.getElementById("btn-exit-editor")?.addEventListener("click", () => {
    state.isEditorUnlocked = false;
    applyAppearanceConfig(state.config);
    switchView("view-home");
    showToast("Saliste del Modo Edición");
  });

  // Cambio de pestañas en edición
  document.querySelectorAll(".editor-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".editor-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".editor-tab-panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(tab.dataset.tab)?.classList.add("active");
    });
  });

  initSectorForms();
  initProductForms();
  initAppearanceLivePreview();
  initSecurityForms();
}

function openPinModal() {
  const modal = document.getElementById("modal-pin");
  const input = document.getElementById("pin-verify-input");
  const err = document.getElementById("pin-error-msg");
  input.value = "";
  err.classList.add("hidden");
  modal.classList.remove("hidden");
  setTimeout(() => input.focus(), 80);
}

function verifyPinAndEnter() {
  const input = document.getElementById("pin-verify-input");
  const err = document.getElementById("pin-error-msg");
  if (input.value.trim() === String(state.config.pin)) {
    state.isEditorUnlocked = true;
    document.getElementById("modal-pin").classList.add("hidden");
    refreshEditorData();
    switchView("view-editor");
  } else {
    err.classList.remove("hidden");
    input.value = "";
    input.focus();
  }
}

export function refreshEditorData() {
  populateSectorSelects();
  renderTypesList();
  renderEditorProductsList();
  loadAppearanceInputs();
  loadSecurityInputs();
}

/* ==================== 1. SECTORES Y PINES DE PRECIO ==================== */
function populateSectorSelects() {
  const parentSel = document.getElementById("sector-parent-select");
  const manageSel = document.getElementById("manage-sector-select");
  const pinProdSel = document.getElementById("pin-product-select");

  if (parentSel) {
    parentSel.innerHTML = `<option value="ROOT">Inicio (Sector principal grande - Sin precio)</option>`;
    state.sectors
      .filter((s) => s.mode !== "products")
      .forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = `Dentro de: ${s.name}`;
        parentSel.appendChild(opt);
      });
  }

  if (manageSel) {
    const prev = manageSel.value || selectedManageSectorId;
    manageSel.innerHTML = `<option value="">-- Selecciona un sector --</option>`;
    state.sectors.forEach((s) => {
      const opt = document.createElement("option");
      opt.value = s.id;
      opt.textContent = `${s.name} (${s.mode === "products" ? "Con precios" : "Subsecciones"})`;
      manageSel.appendChild(opt);
    });
    if (prev && state.sectors.some((s) => s.id === prev)) {
      manageSel.value = prev;
      renderManageSectorWorkspace(prev);
    }
  }

  if (pinProdSel) {
    pinProdSel.innerHTML = `<option value="">-- Selecciona producto a ubicar --</option>`;
    state.products.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} — Bs. ${Number(p.price).toFixed(2)}`;
      pinProdSel.appendChild(opt);
    });
  }
}

function initSectorForms() {
  document.getElementById("form-add-sector")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type='submit']");
    const parentId = document.getElementById("sector-parent-select").value;
    const name = document.getElementById("sector-name-input").value.trim();
    const description = document.getElementById("sector-desc-input").value.trim();
    const mode = document.getElementById("sector-mode-select").value;
    const file = document.getElementById("sector-photo-input").files[0];

    if (!file) return;

    try {
      btn.disabled = true;
      btn.textContent = "Subiendo foto...";
      const photoUrl = await uploadImageToCloudinary(file);
      const now = Date.now();

      await addDoc(collection(db, "sectors"), {
        parentId,
        name,
        description,
        mode,
        photoUrl,
        pins: [],
        photoUpdatedAt: now,
        lastVisitedAt: now
      });

      e.target.reset();
      showToast("✓ Sector creado correctamente");
    } catch (err) {
      console.error(err);
      showToast("Error al crear el sector");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Sector";
    }
  });

  document.getElementById("manage-sector-select")?.addEventListener("change", (e) => {
    selectedManageSectorId = e.target.value;
    renderManageSectorWorkspace(selectedManageSectorId);
  });

  // Guardar cambios de datos de un sector existente
  document.getElementById("form-edit-sector")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!selectedManageSectorId) return;

    const name = document.getElementById("edit-sector-name-input").value.trim();
    const description = document.getElementById("edit-sector-desc-input").value.trim();
    const parentId = document.getElementById("edit-sector-parent-select").value;
    const mode = document.getElementById("edit-sector-mode-select").value;

    try {
      await updateDoc(doc(db, "sectors", selectedManageSectorId), {
        name,
        description,
        parentId,
        mode
      });
      showToast("✓ Datos del sector actualizados");
    } catch (err) {
      console.error(err);
      showToast("Error al actualizar el sector");
    }
  });

  // Reemplazar foto manteniendo los pines existentes para reacomodar si hace falta
  document.getElementById("replace-sector-photo-input")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file || !selectedManageSectorId) return;

    try {
      showToast("Subiendo nueva foto...");
      const photoUrl = await uploadImageToCloudinary(file);
      await updateDoc(doc(db, "sectors", selectedManageSectorId), {
        photoUrl,
        photoUpdatedAt: Date.now()
      });
      showToast("✓ Foto actualizada");
    } catch (err) {
      showToast("Error al actualizar foto");
    }
  });

  document.getElementById("btn-delete-sector")?.addEventListener("click", async () => {
    if (!selectedManageSectorId) return;
    if (!confirm("¿Seguro que deseas eliminar este sector?")) return;
    await deleteDoc(doc(db, "sectors", selectedManageSectorId));
    selectedManageSectorId = "";
    document.getElementById("manage-sector-workspace").classList.add("hidden");
    showToast("Sector eliminado");
  });

  // Tocar en la imagen para agregar un punto de precio
  document.getElementById("pin-canvas-wrapper")?.addEventListener("click", async (e) => {
    const sector = state.sectors.find((s) => s.id === selectedManageSectorId);
    const productId = document.getElementById("pin-product-select").value;
    if (!sector || sector.mode !== "products") return;
    if (!productId) {
      showToast("Primero elige un producto en la lista de arriba");
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(2));
    const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(2));

    const updatedPins = [...(sector.pins || []), { productId, x, y }];
    await updateDoc(doc(db, "sectors", sector.id), {
      pins: updatedPins,
      photoUpdatedAt: Date.now()
    });
    showToast("✓ Precio ubicado en la foto");
  });
}

function renderManageSectorWorkspace(sectorId) {
  const workspace = document.getElementById("manage-sector-workspace");
  const pinBox = document.getElementById("pin-editor-box");
  if (!sectorId) {
    workspace.classList.add("hidden");
    return;
  }

  const sector = state.sectors.find((s) => s.id === sectorId);
  if (!sector) return;

  workspace.classList.remove("hidden");

  // Cargar datos actuales en el formulario de edición del sector
  const editParentSel = document.getElementById("edit-sector-parent-select");
  if (editParentSel) {
    editParentSel.innerHTML = `<option value="ROOT">Inicio (Sector principal grande - Sin precio)</option>`;
    state.sectors
      .filter((s) => s.id !== sector.id && s.mode !== "products")
      .forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = `Dentro de: ${s.name}`;
        editParentSel.appendChild(opt);
      });
    editParentSel.value = sector.parentId || "ROOT";
  }

  document.getElementById("edit-sector-name-input").value = sector.name || "";
  document.getElementById("edit-sector-desc-input").value = sector.description || "";
  document.getElementById("edit-sector-mode-select").value = sector.mode || "subsectors";

  if (sector.mode === "products") {
    pinBox.classList.remove("hidden");
    document.getElementById("pin-canvas-img").src = sector.photoUrl;

    const layer = document.getElementById("pin-markers-layer");
    const summary = document.getElementById("pin-list-summary");
    layer.innerHTML = "";
    summary.innerHTML = "";

    const pins = sector.pins || [];
    pins.forEach((pin, idx) => {
      const prod = state.products.find((p) => p.id === pin.productId);
      const label = prod ? `Bs. ${Number(prod.price).toFixed(2)}` : "?";

      const dot = document.createElement("span");
      dot.className = "price-hotspot";
      dot.style.left = `${pin.x}%`;
      dot.style.top = `${pin.y}%`;
      dot.textContent = label;
      layer.appendChild(dot);

      const row = document.createElement("div");
      row.className = "pin-summary-item";
      row.innerHTML = `
        <span>${prod ? prod.name : "Producto eliminado"} — <strong>${label}</strong></span>
        <button type="button" class="btn btn-danger btn-sm">Quitar</button>
      `;
      row.querySelector("button").addEventListener("click", async () => {
        const nextPins = pins.filter((_, i) => i !== idx);
        await updateDoc(doc(db, "sectors", sector.id), { pins: nextPins });
        showToast("Punto quitado");
      });
      summary.appendChild(row);
    });
  } else {
    pinBox.classList.add("hidden");
  }
}

/* ==================== 2. PRODUCTOS Y TIPOS ==================== */
function renderTypesList() {
  const tagsBox = document.getElementById("types-tags-list");
  const prodTypeSel = document.getElementById("prod-type-select");
  if (!tagsBox || !prodTypeSel) return;

  tagsBox.innerHTML = "";
  prodTypeSel.innerHTML = "";

  const sorted = [...state.productTypes].sort((a, b) => a.localeCompare(b));
  sorted.forEach((t) => {
    const opt = document.createElement("option");
    opt.value = t;
    opt.textContent = t;
    prodTypeSel.appendChild(opt);

    const tag = document.createElement("span");
    tag.className = "type-tag";
    tag.innerHTML = `${t} <button type="button" style="border:none;background:none;cursor:pointer;color:var(--danger-color);">✕</button>`;
    tag.querySelector("button").addEventListener("click", async () => {
      const next = state.productTypes.filter((item) => item !== t);
      await setDoc(doc(db, "settings", "catalogMeta"), { types: next }, { merge: true });
    });
    tagsBox.appendChild(tag);
  });
}

function initProductForms() {
  document.getElementById("form-add-type")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("new-type-input");
    const val = input.value.trim();
    if (!val) return;
    const next = [...new Set([...state.productTypes, val])];
    await setDoc(doc(db, "settings", "catalogMeta"), { types: next }, { merge: true });
    input.value = "";
    showToast("✓ Tipo agregado");
  });

  document.getElementById("form-save-product")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button[type='submit']");
    const id = document.getElementById("prod-id-hidden").value;
    const file = document.getElementById("prod-photo-input").files[0];

    const payload = {
      type: document.getElementById("prod-type-select").value,
      name: document.getElementById("prod-name-input").value.trim(),
      price: Number(document.getElementById("prod-price-input").value),
      code: document.getElementById("prod-code-input").value.trim(),
      color: document.getElementById("prod-color-input").value.trim(),
      size: document.getElementById("prod-size-input").value.trim(),
      finish: document.getElementById("prod-finish-input").value.trim(),
      hardness: document.getElementById("prod-hardness-input").value.trim(),
      description: document.getElementById("prod-desc-input").value.trim(),
      updatedAt: Date.now()
    };

    try {
      btn.disabled = true;
      btn.textContent = "Guardando...";

      if (file) {
        payload.photoUrl = await uploadImageToCloudinary(file);
      }

      if (id) {
        await updateDoc(doc(db, "products", id), payload);
        showToast("✓ Producto actualizado");
      } else {
        payload.photoUrl = payload.photoUrl || "";
        await addDoc(collection(db, "products"), payload);
        showToast("✓ Producto creado");
      }
      resetProductForm();
    } catch (err) {
      console.error(err);
      showToast("Error al guardar producto");
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar Producto";
    }
  });

  document.getElementById("btn-reset-prod-form")?.addEventListener("click", resetProductForm);
}

function resetProductForm() {
  document.getElementById("form-save-product").reset();
  document.getElementById("prod-id-hidden").value = "";
  document.getElementById("product-form-title").textContent = "Agregar / Editar Producto";
}

function renderEditorProductsList() {
  const container = document.getElementById("editor-products-list");
  if (!container) return;
  container.innerHTML = "";

  state.products.forEach((p) => {
    const row = document.createElement("div");
    row.className = "editor-prod-row";
    row.innerHTML = `
      <div>
        <strong>${p.name}</strong> (${p.type}) — <strong>Bs. ${Number(p.price).toFixed(2)}</strong>
        <div class="muted-text">${[p.code, p.color, p.size].filter(Boolean).join(" • ")}</div>
      </div>
      <div style="display:flex; gap:0.35rem;">
        <button type="button" class="btn btn-secondary btn-sm btn-edit-p">Editar</button>
        <button type="button" class="btn btn-danger btn-sm btn-del-p">✕</button>
      </div>
    `;

    row.querySelector(".btn-edit-p").addEventListener("click", () => {
      document.getElementById("prod-id-hidden").value = p.id;
      document.getElementById("prod-type-select").value = p.type;
      document.getElementById("prod-name-input").value = p.name;
      document.getElementById("prod-price-input").value = p.price;
      document.getElementById("prod-code-input").value = p.code || "";
      document.getElementById("prod-color-input").value = p.color || "";
      document.getElementById("prod-size-input").value = p.size || "";
      document.getElementById("prod-finish-input").value = p.finish || "";
      document.getElementById("prod-hardness-input").value = p.hardness || "";
      document.getElementById("prod-desc-input").value = p.description || "";
      document.getElementById("product-form-title").textContent = `Editando: ${p.name}`;
      document.getElementById("form-save-product").scrollIntoView({ behavior: "smooth" });
    });

    row.querySelector(".btn-del-p").addEventListener("click", async () => {
      if (!confirm(`¿Eliminar "${p.name}"?`)) return;
      await deleteDoc(doc(db, "products", p.id));
      showToast("Producto eliminado");
    });

    container.appendChild(row);
  });
}

/* ==================== 3. APARIENCIA CON VISTA PREVIA EN VIVO ==================== */
function loadAppearanceInputs() {
  const c = state.config;
  document.getElementById("cfg-title-input").value = c.title || "";
  document.getElementById("cfg-subtitle-input").value = c.subtitle || "";
  document.getElementById("cfg-font-size").value = c.fontSize || 16;
  document.getElementById("font-size-val").textContent = c.fontSize || 16;
  document.getElementById("cfg-breadcrumb-size").value = c.breadcrumbSize || 14;
  document.getElementById("breadcrumb-size-val").textContent = c.breadcrumbSize || 14;
  document.getElementById("cfg-bg-light").value = c.bgLight || "#f5f7fa";
  document.getElementById("cfg-btn-primary").value = c.btnPrimary || "#0f766e";
  document.getElementById("cfg-btn-text").value = c.btnText || "#ffffff";
  document.getElementById("cfg-breadcrumb-color").value = c.breadcrumbColor || "#0f766e";
  document.getElementById("cfg-layout-grid").value = c.layoutGrid || "grid";
  updateLivePreviewBox();
}

function updateLivePreviewBox() {
  const draft = readAppearanceDraft();
  const box = document.getElementById("live-preview-box");
  const prevTitle = document.getElementById("preview-title-text");
  const prevBtn = document.getElementById("preview-sample-btn");
  const prevBread = document.getElementById("preview-breadcrumb");

  document.getElementById("font-size-val").textContent = draft.fontSize;
  document.getElementById("breadcrumb-size-val").textContent = draft.breadcrumbSize;

  box.style.backgroundColor = draft.bgLight;
  prevTitle.textContent = draft.title || "Título de ejemplo";
  prevTitle.style.fontSize = `${draft.fontSize * 1.3}px`;
  prevBtn.style.backgroundColor = draft.btnPrimary;
  prevBtn.style.color = draft.btnText;
  prevBtn.style.fontSize = `${draft.fontSize}px`;
  prevBread.style.color = draft.breadcrumbColor;
  prevBread.style.fontSize = `${draft.breadcrumbSize}px`;
}

function readAppearanceDraft() {
  return {
    title: document.getElementById("cfg-title-input").value.trim(),
    subtitle: document.getElementById("cfg-subtitle-input").value.trim(),
    fontSize: Number(document.getElementById("cfg-font-size").value),
    breadcrumbSize: Number(document.getElementById("cfg-breadcrumb-size").value),
    bgLight: document.getElementById("cfg-bg-light").value,
    btnPrimary: document.getElementById("cfg-btn-primary").value,
    btnText: document.getElementById("cfg-btn-text").value,
    breadcrumbColor: document.getElementById("cfg-breadcrumb-color").value,
    layoutGrid: document.getElementById("cfg-layout-grid").value
  };
}

function initAppearanceLivePreview() {
  [
    "cfg-title-input",
    "cfg-subtitle-input",
    "cfg-font-size",
    "cfg-breadcrumb-size",
    "cfg-bg-light",
    "cfg-btn-primary",
    "cfg-btn-text",
    "cfg-breadcrumb-color",
    "cfg-layout-grid"
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateLivePreviewBox);
    document.getElementById(id)?.addEventListener("change", updateLivePreviewBox);
  });

  document.getElementById("btn-save-appearance")?.addEventListener("click", async () => {
    const draft = readAppearanceDraft();
    await setDoc(doc(db, "settings", "appConfig"), draft, { merge: true });
    showToast("✓ Apariencia guardada para toda la tienda");
  });

  document.getElementById("btn-reset-appearance")?.addEventListener("click", () => {
    loadAppearanceInputs();
    showToast("Vista previa restaurada");
  });
}

/* ==================== 4. SEGURIDAD Y TIEMPOS ==================== */
function loadSecurityInputs() {
  document.getElementById("cfg-visit-days").value = state.config.visitAlertDays || 15;
  document.getElementById("cfg-warn-days").value = state.config.warnDays || 15;
  document.getElementById("cfg-danger-days").value = state.config.dangerDays || 30;
}

function initSecurityForms() {
  document.getElementById("form-change-pin")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const newPin = document.getElementById("new-pin-input").value.trim();
    if (!/^\d{4}$/.test(newPin)) {
      showToast("El PIN debe tener exactamente 4 números");
      return;
    }
    await setDoc(doc(db, "settings", "appConfig"), { pin: newPin }, { merge: true });
    e.target.reset();
    showToast("✓ PIN actualizado correctamente");
  });

  document.getElementById("form-save-timers")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const visitAlertDays = Number(document.getElementById("cfg-visit-days").value);
    const warnDays = Number(document.getElementById("cfg-warn-days").value);
    const dangerDays = Number(document.getElementById("cfg-danger-days").value);

    await setDoc(
      doc(db, "settings", "appConfig"),
      { visitAlertDays, warnDays, dangerDays },
      { merge: true }
    );
    showToast("✓ Tiempos de alerta guardados");
  });
}
