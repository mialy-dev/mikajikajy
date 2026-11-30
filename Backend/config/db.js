import pg from "pg";
import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";
const databaseUrl = process.env.DATABASE_URL;

// SSL requis pour Neon (Vercel), inutile pour un PostgreSQL local
const isLocalUrl =
  !!databaseUrl && /@(localhost|127\.0\.0\.1)(:|\/)/.test(databaseUrl);
const sslConfig = { rejectUnauthorized: false };

// On construit la configuration idéale selon l'environnement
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

// ✅ CORRECTION ICI : On utilise l'objet 'config' qu'on vient de construire !
export const pool = new pg.Pool(config);

export default pool;