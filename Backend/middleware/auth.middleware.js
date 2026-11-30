// Compatibilité avec les anciens imports : utilise la protection commune
// qui accepte le cookie HttpOnly ou l'en-tête Authorization et relit le rôle en base.
export { protect, protect as authenticate } from "./auth.js";
