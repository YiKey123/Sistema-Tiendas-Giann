import { db, doc, setDoc, uploadImageToCloudinary } from "./firebase-config.js";
import { state, showToast } from "./state.js";

export function renderQrCard() {
  const container = document.getElementById("qr-image-container");
  const dateEl = document.getElementById("qr-updated-date");
  if (!container || !dateEl) return;

  if (state.config.qrUrl) {
    container.innerHTML = `<img src="${state.config.qrUrl}" alt="QR de pagos de la tienda" />`;
    const dateStr = state.config.qrUpdatedAt
      ? new Date(state.config.qrUpdatedAt).toLocaleDateString("es-BO", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        })
      : "Fecha no disponible";
    dateEl.textContent = `Actualizado el: ${dateStr}`;
  } else {
    container.innerHTML = `<p class="muted-text">Aún no se ha cargado un QR de pago.</p>`;
    dateEl.textContent = "Sin fecha registrada";
  }
}

export function initQrEvents() {
  const modal = document.getElementById("modal-qr-upload");
  const openBtn = document.getElementById("btn-update-qr");
  const cancelBtn = document.getElementById("btn-cancel-qr");
  const saveBtn = document.getElementById("btn-save-qr");

  openBtn?.addEventListener("click", () => {
    document.getElementById("qr-pin-input").value = "";
    document.getElementById("qr-file-input").value = "";
    modal.classList.remove("hidden");
  });

  cancelBtn?.addEventListener("click", () => {
    modal.classList.add("hidden");
  });

  saveBtn?.addEventListener("click", async () => {
    const pin = document.getElementById("qr-pin-input").value.trim();
    const file = document.getElementById("qr-file-input").files[0];

    if (pin !== String(state.config.pin)) {
      showToast("❌ PIN incorrecto");
      return;
    }
    if (!file) {
      showToast("Selecciona una imagen de QR primero");
      return;
    }

    try {
      saveBtn.disabled = true;
      saveBtn.textContent = "Subiendo QR...";
      const url = await uploadImageToCloudinary(file);
      const now = Date.now();

      await setDoc(
        doc(db, "settings", "appConfig"),
        { qrUrl: url, qrUpdatedAt: now },
        { merge: true }
      );

      modal.classList.add("hidden");
      showToast("✓ QR de pagos actualizado");
    } catch (err) {
      console.error(err);
      showToast("Error al subir el QR");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Subir Nuevo QR";
    }
  });
}
