import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes.js";
import chantierRoutes from "./routes/chantier.routes.js";
import pvRoutes from "./routes/pv.routes.js";

   const express = require('express');
   const cors = require('cors');

const app = express();

app.use(helmet());

app.use(cors({
     origin: 'https://mikajikajy.vercel.app', // Autorise spécifiquement votre frontend
     methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
     allowedHeaders: ['Content-Type', 'Authorization'],
     credentials: true // Important si vous utilisez des cookies/sessions
   }));

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));
app.use('/api/auth', require('./routes/auth')); 

app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300
}));

app.get("/", (req, res) => {
  res.json({
    application: "E-KAJY",
    message: "Bienvenue sur E-KAJY",
    status: "Opérationnel"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    application: "E-KAJY",
    status: "OK"
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/chantiers", chantierRoutes);
app.use("/api/pv", pvRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route introuvable"
  });
});

app.use((err, req, res, next) => {
  console.error("Erreur serveur :", err);

  res.status(err.status || 500).json({
    success: false,
    message: err.status
      ? err.message
      : "Erreur interne du serveur"
  });
});

export default app;
