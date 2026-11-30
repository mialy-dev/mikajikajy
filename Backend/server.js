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

const app = express();

const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === "production";

// Domaines autorisés (FRONTEND_URL peut contenir plusieurs URL séparées par des virgules)
const allowedOrigins = [
  ...(process.env.FRONTEND_URL || "").split(","),
  "https://mikajikajy.vercel.app",
  "http://localhost:5173",
]
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

// Derrière le proxy Vercel (cookies secure, rate limit, IP réelle)
app.set("trust proxy", 1);

// Sécurité HTTP (autorise les réponses lues par un autre domaine)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// CORS : gère aussi automatiquement les requêtes OPTIONS (pré-vérification)
app.use(
  cors({
    origin(origin, callback) {
      // Pas d'origine : appel direct, test, Postman
      if (!origin) return callback(null, true);

      const cleanOrigin = origin.replace(/\/$/, "");
      // false (et non Error) : le navigateur refuse proprement, sans erreur 500
      return callback(null, allowedOrigins.includes(cleanOrigin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Middlewares
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Route principale
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Bienvenue sur le backend EKAJY",
    status: "Serveur opérationnel",
  });
});

// Vérification du backend et de PostgreSQL
app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      success: true,
      database: "Connectée",
      date: result.rows[0].now,
    });
  } catch (error) {
    console.error("Erreur PostgreSQL :", error.code, error.message);

    res.status(500).json({
      success: false,
      database: "Erreur",
      code: error.code,
      message: isProd
        ? "Impossible de se connecter à la base de données."
        : error.message,
    });
  }
});

// Routes API
app.use("/api/auth", authRoutes);
app.use("/api/chantiers", chantierRoutes);
app.use("/api/pv", pvRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/licence", licenceRoutes);

// Route introuvable
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route introuvable" });
});

// Gestion centralisée des erreurs
app.use((err, req, res, next) => {
  const status = err.status || 500;

  if (status >= 500) {
    console.error("ERREUR SERVEUR:", err.code, err.message, err.stack);
  }

  res.status(status).json({
    success: false,
    message: status >= 500 ? "Erreur interne du serveur." : err.message,
    debug:
      status >= 500 && !isProd
        ? { code: err.code, message: err.message, detail: err.detail }
        : undefined,
    errors: err.errors,
  });
});

// Évite qu'une erreur non gérée fasse planter la fonction
process.on("unhandledRejection", (reason) => {
  console.error("Promesse rejetée non gérée :", reason);
});

// Démarrage local uniquement
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
  });
}

// Export pour Vercel
export default app;