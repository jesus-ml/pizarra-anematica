// Configuración de Firebase: es el mismo proyecto «Pensamiento Critico» de La apuesta de confianza.
// Estas claves NO son secretas: en una app web siempre son públicas.
// Lo que protege los datos son las reglas de database.rules.json.
export const firebaseConfig = {
  apiKey: "AIzaSyBNgT_aLmnvlUcMPF7gv5unBWtMowiPsC8",
  authDomain: "pensamiento-critico-738ed.firebaseapp.com",
  // Dirección de la Realtime Database (aparece arriba de la pestaña «Datos»).
  // Si elegiste otra ubicación distinta de us-central1, cámbiala por la que te muestre la consola.
  databaseURL: "https://pensamiento-critico-738ed-default-rtdb.firebaseio.com",
  projectId: "pensamiento-critico-738ed",
  storageBucket: "pensamiento-critico-738ed.firebasestorage.app",
  messagingSenderId: "819565444399",
  appId: "1:819565444399:web:18c9b7687ec7e7b16f75da"
};

// Dirección del Worker de Cloudflare que arma presentaciones con IA (ver worker.js y README).
// Déjala vacía para ocultar el botón «Armar con IA»; el flujo de copiar prompt e importar JSON sigue funcionando.
export const IA_URL = "";
