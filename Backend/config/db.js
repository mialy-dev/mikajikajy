
import pg from "pg";
import "dotenv/config";

const isProduction = process.env.NODE_ENV === "production";
const databaseUrl = process.env.DATABASE_URL;

const isLocalUrl =
  databaseUrl && /@(localhost|127\.0\.0\.1)(:|\/)/.test(databaseUrl);

const config = databaseUrl
  ? {
      connectionString: databaseUrl,
      ssl: isLocalUrl ? false : { rejectUnauthorized: false },
    }
  : {
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 5432),
      database: process.env.DB_NAME || "ekajy",
      user: process.env.DB_USER || "postgres",
      password: process.env.DB_PASSWORD,
      ssl: isProduction ? { rejectUnauthorized: false } : false,
    };

const pool = new pg.Pool({
  ...config,
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (err) => {
  console.error("Erreur PostgreSQL :", err.message);
});

export { pool };
export default pool;
