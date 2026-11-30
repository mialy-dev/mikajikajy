import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes.js";
import chantierRoutes from "./routes/chantier.routes.js";
import pvRoutes from "./routes/pv.routes.js";

const app = express();

app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

const allowedOrigins = [
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((u) => u.trim().replace(/\/$/, ""))
    .filter(Boolean),
  "https://mikajikajy.vercel.app",
  "http://localhost:5173",
];

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    const clean = origin.replace(/\/$/, "");
    // false (et non Error) : pas de 500, le navigateur refuse proprement
    return callback(null, allowedOrigins.includes(clean));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
}));

app.get("/", (req, res) => {
  res.json({ application: "E-KAJY", message: "Bienvenue sur E-KAJY", status: "Opérationnel" });
});

app.get("/api/health", (req, res) => {
  res.json({ application: "E-KAJY", status: "OK" });
});

app.use("/api/auth", authRoutes);
app.use("/api/chantiers", chantierRoutes);
app.use("/api/pv", pvRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route introuvable" });
});

app.use((err, req, res, next) => {
  console.error("Erreur serveur :", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.status ? err.message : "Erreur interne du serveur",
  });
});

export default app;