
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import pool from "./config/db.js";
import authRoutes from "./routes/auth.js";
import chantierRoutes from "./routes/chantier.routes.js";
import pvRoutes from "./routes/pv.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import licenceRoutes from "./routes/licences.js";

process.on("unhandledRejection", (err) => {
  console.error("❌ unhandledRejection :", err);
});

process.on("uncaughtException", (err) => {
  console.error("❌ uncaughtException :", err);
});

const app = express();

const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === "production";

// ======================================
// 1. CONFIGURATION DU PROXY
// ======================================

app.set("trust proxy", 1);

// ======================================
// 2. CONFIGURATION CORS
// ======================================

const allowedOrigins = [
  process.env.FRONTEND_URL,
  "https://mikajikajy.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
]
  .filter(Boolean)
  .flatMap((value) => value.split(","))
  .map((url) => url.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
      return callback(null, true);
    }

    console.warn("🚫 Origine bloquée par CORS :", origin);
    return callback(new Error("Origine non autorisée par CORS"));
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
  ],

  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// ======================================
// 3. CONFIGURATION DE SÉCURITÉ
// ======================================

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  })
);

// ======================================
// 4. MIDDLEWARES
// ======================================

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ======================================
// 5. ROUTE PRINCIPALE
// ======================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Bienvenue sur le backend EKAJY",
    status: "Serveur opérationnel",
  });
});

// ======================================
// 6. VÉRIFICATION SERVEUR + POSTGRESQL
// ======================================

app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.status(200).json({
      success: true,
      server: "Connecté",
      database: "Connectée",
      date: result.rows[0].now,
    });

  } catch (error) {
    console.error("❌ Erreur PostgreSQL :", error);

    res.status(500).json({
      success: false,
      database: "Erreur",
      message: isProd
        ? "Impossible de se connecter à la base de données."
        : error.message,
    });
  }
});

// ======================================
// 7. ROUTES API
// ======================================

app.use("/api/auth", authRoutes);
app.use("/api/chantiers", chantierRoutes);
app.use("/api/pv", pvRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/licence", licenceRoutes);

// ======================================
// 8. ROUTE NON TROUVÉE
// ======================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route introuvable",
    path: req.originalUrl,
  });
});

// ======================================
// 9. GESTION DES ERREURS
// ======================================

app.use((err, req, res, next) => {
  console.error("❌ ERREUR SERVEUR :", err.message);

  const status = err.status || 500;

  res.status(status).json({
    success: false,
    message:
      status >= 500
        ? "Erreur interne du serveur."
        : err.message,

    debug:
      status >= 500 && !isProd
        ? {
            code: err.code,
            detail: err.detail,
          }
        : undefined,
  });
});

// ======================================
// 10. DÉMARRAGE DU SERVEUR
// ======================================

if (!process.env.VERCEL) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`✅ Serveur EKAJY démarré sur le port ${PORT}`);
    console.log("🌍 Origines autorisées :", allowedOrigins);
  });
}

// Export pour Vercel
export default app;
