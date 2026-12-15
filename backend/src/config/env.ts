import dotenv from "dotenv";

dotenv.config();

const PLACEHOLDER_KEYS = new Set([
  "",
  "MY_GEMINI_API_KEY",
  "YOUR_GEMINI_API_KEY",
  "YOUR_API_KEY",
  "REPLACE_ME",
]);

function cleanEnvKey(val: string | undefined): string {
  const trimmed = (val || "").trim();
  return PLACEHOLDER_KEYS.has(trimmed) ? "" : trimmed;
}

export const ENV = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: parseInt(process.env.PORT || "3000", 10),
  MONGODB_URI: (process.env.MONGODB_URI || "").trim(),
  FRONTEND_URL: process.env.FRONTEND_URL || process.env.APP_URL || "http://localhost:3000",
  GEMINI_API_KEY: cleanEnvKey(process.env.GEMINI_API_KEY || process.env.Gemini_apikey),
  GROQ_API_KEY: cleanEnvKey(process.env.GROQ_API_KEY),
  JWT_SECRET:
    (process.env.JWT_SECRET || "").trim() ||
    (process.env.JWT_SECRET_KEY || "").trim() ||
    "docuforge-local-dev-jwt-secret",
  RATE_LIMIT_WINDOW_MS: parseInt(
    process.env.RATE_LIMIT_WINDOW_MS || "60000",
    10
  ),
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX || "20", 10),
  // Pinecone (vector DB for RAG)
  PINECONE_API_KEY: cleanEnvKey(process.env.PINECONE_API_KEY),
  PINECONE_INDEX: (process.env.PINECONE_INDEX || "quickstart").trim(),
  PINECONE_ENVIRONMENT: (process.env.PINECONE_ENVIRONMENT || "").trim(),
} as const;
