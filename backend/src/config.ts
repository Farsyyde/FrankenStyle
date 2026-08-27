import "dotenv/config";

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required(
    "DATABASE_URL",
    "postgres://postgres:postgres@localhost:5432/fudit"
  ),
  jwtSecret: required("JWT_SECRET", "dev-only-insecure-secret-change-me"),
  siweDomain: required("SIWE_DOMAIN", "localhost:5173"),
  siweUri: required("SIWE_URI", "http://localhost:5173"),
  frontendOrigin: required("FRONTEND_ORIGIN", "http://localhost:5173"),
  nodeEnv: process.env.NODE_ENV ?? "development",
};
