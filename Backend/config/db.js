import pg from "pg";
import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";
const databaseUrl = process.env.DATABASE_URL;

// SSL requis pour Neon (Vercel), inutile pour un PostgreSQL local
const isLocalUrl =
  !!databaseUrl && /@(localhost|127\.0\.0\.1)(:|\/)/.test(databaseUrl);
const sslConfig = { rejectUnauthorized: false };

const config = databaseUrl
  ? {
      connectionString: databaseUrl,
      ssl: isLocalUrl ? false : sslConfig,
    }
  : {
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || "ekajy",
      user: process.env.DB_USER || "postgres",
      password: process.env.DB_PASSWORD,
      ssl: isProduction ? sslConfig : false,
    };

// Réglages adaptés à Vercel : peu de connexions par instance
export const pool = new pg.Pool({
  ...config,
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

// Évite qu'une connexion coupée fasse planter la fonction
pool.on("error", (err) => {
  console.error("Erreur PostgreSQL (pool) :", err.code, err.message);
});

export default pool;