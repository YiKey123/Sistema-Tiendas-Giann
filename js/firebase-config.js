import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDFYhkFG57VvlB3LTteuPZ2rtIu3BmuxmI",
  authDomain: "tiendas-giann.firebaseapp.com",
  projectId: "tiendas-giann",
  storageBucket: "tiendas-giann.firebasestorage.app",
  messagingSenderId: "1059086266997",
  appId: "1:1059086266997:web:74fed71b68b77cfb4a3e3c",
  measurementId: "G-NP4F9ZWZJS"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Configuración de Cloudinary (Gratis, Unsigned)
export const CLOUDINARY_CONFIG = {
  cloudName: "ncioou9f",
  uploadPreset: "tiendas_giann_preset"
};

/**
 * Comprime una imagen en el navegador antes de subirla a Cloudinary
 * para que cargue rápido con datos móviles y ocupe poco espacio.
 */
async function compressImage(file, maxWidth = 1280, quality = 0.82) {
  return new Promise((resolve) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      img.src = e.target.result;
    };
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => resolve(blob || file),
        "image/jpeg",
        quality
      );
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Sube la imagen comprimida a Cloudinary y devuelve la URL segura.
 */
export async function uploadImageToCloudinary(file) {
  const compressedBlob = await compressImage(file);
  const formData = new FormData();
  formData.append("file", compressedBlob);
  formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);

  const url = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/image/upload`;
  const response = await fetch(url, {
    method: "POST",
    body: formData
  });

  if (!response.ok) {
    throw new Error("Error al subir la imagen a Cloudinary");
  }

  const data = await response.json();
  return data.secure_url;
}

export {
  collection,
  doc,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
};
