import { db, doc, collection, onSnapshot } from "./firebase-config.js";
import { state, DEFAULT_CONFIG, initLocalTheme, applyAppearanceConfig } from "./state.js";
import {
  renderRootSectors,
  renderCurrentSectorView,
  renderHistoryView,
  initNavigationEvents
} from "./navigation.js";
import { renderCatalogList, initCatalogEvents } from "./catalog.js";
import { renderQrCard, initQrEvents } from "./qr.js";
import { initEditorEvents, refreshEditorData } from "./editor.js";

function bootstrapApp() {
  // 1. Iniciar tema Claro por defecto guardado localmente en cada dispositivo
  initLocalTheme();

  // 2. Registrar eventos de todos los módulos
  initNavigationEvents();
  initCatalogEvents();
  initQrEvents();
  initEditorEvents();

  // 3. Escuchar configuración general en tiempo real
  onSnapshot(doc(db, "settings", "appConfig"), (snap) => {
    if (snap.exists()) {
      state.config = { ...DEFAULT_CONFIG, ...snap.data() };
    } else {
      state.config = { ...DEFAULT_CONFIG };
    }
    applyAppearanceConfig(state.config);
    renderQrCard();
    if (state.isEditorUnlocked) refreshEditorData();
  });

  // 4. Escuchar tipos de producto en tiempo real
  onSnapshot(doc(db, "settings", "catalogMeta"), (snap) => {
    if (snap.exists() && Array.isArray(snap.data().types)) {
      state.productTypes = snap.data().types;
    }
    if (state.isEditorUnlocked) refreshEditorData();
  });

  // 5. Escuchar sectores en tiempo real
  onSnapshot(collection(db, "sectors"), (snapshot) => {
    state.sectors = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderRootSectors();
    renderHistoryView();
    if (state.currentPath.length > 0) renderCurrentSectorView();
    if (state.isEditorUnlocked) refreshEditorData();
  });

  // 6. Escuchar productos en tiempo real
  onSnapshot(collection(db, "products"), (snapshot) => {
    state.products = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderCatalogList();
    if (state.currentPath.length > 0) renderCurrentSectorView();
    if (state.isEditorUnlocked) refreshEditorData();
  });
}

document.addEventListener("DOMContentLoaded", bootstrapApp);
